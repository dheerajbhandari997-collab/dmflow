// pm2 process config for dmflow (Next.js 16, `next start`).
// Usage on the VM:  pm2 start deploy/ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [
    {
      name: "dmflow",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      cwd: __dirname + "/..",
      instances: 1, // free-tier box: keep it single. Bump to "max" only if CPU/RAM allow.
      exec_mode: "fork",
      max_memory_restart: "768M",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
      },
      // App reads secrets from .env.local (Next loads it automatically).
      // Do NOT put secrets here — this file is committed to git.
    },
    {
      // BullMQ worker: processes comment / postback / reminder / maintenance queues.
      name: "dmflow-worker",
      script: "node",
      // Standalone node needs --env-file (Next loads .env.local itself; this doesn't).
      // --import tsx runs the TypeScript worker without a separate build step.
      args: "--env-file=.env.local --import tsx src/worker.ts",
      interpreter: "none", // exec `node …` directly instead of wrapping it
      cwd: __dirname + "/..",
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
