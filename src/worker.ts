// Standalone BullMQ worker process. Run via pm2:
//   node --env-file=.env.local --import tsx src/worker.ts
// Processes comment / postback / reminder queues + daily token-refresh maintenance.
import { Worker } from "bullmq";
import { connection } from "./lib/queue/connection";
import { maintenanceQueue } from "./lib/queue/queues";
import { handleComment, handlePostback, handleReminder, handleAiDm, refreshTokens } from "./lib/queue/handlers";

const log = (...args: unknown[]) => console.log(new Date().toISOString(), ...args);

// Comment → DM. Concurrency 5; global limiter as a soft cap against Meta's per-account rate.
const commentWorker = new Worker(
  "comment",
  async (job) => handleComment(job.data, { lastAttempt: job.attemptsMade >= (job.opts.attempts ?? 1) - 1 }),
  {
    connection,
    concurrency: 5,
    limiter: { max: 10, duration: 1000 },
  }
);

const postbackWorker = new Worker("postback", async (job) => handlePostback(job.data), {
  connection,
  concurrency: 5,
});

const reminderWorker = new Worker("reminder", async (job) => handleReminder(job.data), {
  connection,
  concurrency: 5,
});

// AI DM auto-reply. Lower concurrency — each job makes a Claude call + IG send.
const aiDmWorker = new Worker("aiDm", async (job) => handleAiDm(job.data), {
  connection,
  concurrency: 3,
  limiter: { max: 10, duration: 1000 },
});

const maintenanceWorker = new Worker(
  "maintenance",
  async (job) => {
    if (job.name === "refresh-tokens") return refreshTokens();
    return { skipped: "unknown_job" };
  },
  { connection }
);

for (const [name, w] of [
  ["comment", commentWorker],
  ["postback", postbackWorker],
  ["reminder", reminderWorker],
  ["aiDm", aiDmWorker],
  ["maintenance", maintenanceWorker],
] as const) {
  w.on("failed", (job, err) => log(`[${name}] job ${job?.id} failed:`, err?.message));
  w.on("error", (err) => log(`[${name}] worker error:`, err.message));
}

// Schedule the daily token refresh (idempotent — fixed jobId, upserts the schedule).
maintenanceQueue
  .add("refresh-tokens", {}, { repeat: { pattern: "0 3 * * *" }, jobId: "refresh-tokens-daily" })
  .then(() => log("scheduled daily token refresh"))
  .catch((err) => log("failed to schedule token refresh:", err?.message));

log("dmflow worker started — comment, postback, reminder, aiDm, maintenance");

// Graceful shutdown so pm2 restarts/reloads don't drop in-flight jobs.
async function shutdown() {
  log("shutting down workers…");
  await Promise.all([
    commentWorker.close(),
    postbackWorker.close(),
    reminderWorker.close(),
    aiDmWorker.close(),
    maintenanceWorker.close(),
  ]);
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
