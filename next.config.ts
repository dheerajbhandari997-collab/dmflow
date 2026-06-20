import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the queue libs out of the bundle; they're Node-only and used server-side.
  serverExternalPackages: ["bullmq", "ioredis"],
};

export default nextConfig;
