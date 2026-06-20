import type { ConnectionOptions } from "bullmq";

// Local Redis on the same VM (bind 127.0.0.1). BullMQ creates/manages its own
// ioredis instances from these options (and sets maxRetriesPerRequest itself).
export const connection: ConnectionOptions = {
  host: process.env.REDIS_HOST ?? "127.0.0.1",
  port: Number(process.env.REDIS_PORT ?? 6379),
};
