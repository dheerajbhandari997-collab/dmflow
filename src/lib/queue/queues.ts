import { Queue } from "bullmq";
import { connection } from "./connection";

// Job payload shapes (mirror the old Inngest event data).
export type CommentJob = {
  igUserId: string;
  commentId: string;
  text: string;
  fromId: string;
  fromUsername: string | null;
  mediaId: string;
};
export type PostbackJob = { igUserId: string; senderId: string; payload: string };
export type ReminderJob = { igUserId: string; senderId: string; automationId: string; sort?: number };
export type AiDmJob = { igUserId: string; senderId: string; text: string; mid: string };

// Sensible defaults: retry transient failures, keep recent history bounded.
const defaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 5000 },
  removeOnComplete: 1000, // keep last 1000 completed for visibility
  removeOnFail: 5000,
};

export const REMINDER_DELAY_MS = 12 * 60 * 60 * 1000; // 12 hours

export const commentQueue = new Queue<CommentJob>("comment", { connection, defaultJobOptions });
export const postbackQueue = new Queue<PostbackJob>("postback", { connection, defaultJobOptions });
export const reminderQueue = new Queue<ReminderJob>("reminder", { connection, defaultJobOptions });
export const aiDmQueue = new Queue<AiDmJob>("aiDm", { connection, defaultJobOptions });
// Repeatable maintenance jobs (e.g. daily token refresh).
export const maintenanceQueue = new Queue("maintenance", { connection, defaultJobOptions });
