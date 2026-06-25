import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the queue libs out of the bundle; they're Node-only and used server-side.
  serverExternalPackages: ["bullmq", "ioredis"],
  // Card image uploads go through a Server Action — raise the 1MB default so photos fit.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
