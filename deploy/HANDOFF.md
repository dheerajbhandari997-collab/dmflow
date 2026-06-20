# HANDOFF — context for the OCI-side Claude Code session

You are now the Claude Code session running **on the OCI VM** (Oracle Cloud Always-Free).
A separate Claude session on the user's Mac did the planning + GitHub push and wrote this brief.
Read this, then execute `deploy/DEPLOY.md` step by step. Don't re-litigate the decisions below.

## What this is
**dmflow** = Next.js 16 + Supabase + Inngest app (Instagram DM automation; Meta webhooks + Razorpay).
**Goal:** migrate it OFF Vercel onto THIS VM for $0 hosting, keeping the SAME domain
`app.douyinshop.in`. Because the domain is unchanged, **no webhook/OAuth/Razorpay/Inngest URLs change** —
the cutover is just flipping ONE Cloudflare DNS record at the end.

## Locked decisions (do not second-guess)
- **Runtime:** native **pm2 + nginx**, Node 20 LTS. No Docker.
- **TLS:** Cloudflare **orange-cloud proxy + Origin Certificate** (15-yr, no certbot/Let's Encrypt).
  Cloudflare SSL mode = **Full (strict)**.
- **Supabase + Inngest:** stay hosted. Do NOT self-host them.
- **Domain/DNS:** `app.douyinshop.in`, DNS on Cloudflare, currently CNAME→Vercel.
- **This VM public IP:** `140.245.12.107`.

## Current status
- Done: repo pushed, runbook written, repo cloned here.
- Not done: everything on this box — system deps, build, pm2, Cloudflare origin cert, nginx,
  the TWO firewalls (instance firewalld/ufw + OCI VCN Security List — the #1 gotcha), validation,
  and the final DNS cutover. **Vercel is still live and serving** until the DNS flip (step 8),
  so there is zero downtime pressure and instant rollback.

## Things the user must provide as you go
1. **Env vars** — copy EVERY value from Vercel dashboard (Settings → Environment Variables) into
   `.env.local` here. Same values. `NEXT_PUBLIC_APP_URL=https://app.douyinshop.in` (unchanged).
2. **Cloudflare Origin cert** — user generates it in Cloudflare dashboard (SSL/TLS → Origin Server),
   pastes cert+key into `/etc/ssl/cloudflare/origin.pem` + `origin.key` (step 4).

## Watch-outs
- If this is an **ARM Ampere A1** shape (check `free -h` → ~24G RAM), add 2G swap BEFORE `npm run build`
  or it gets OOM-killed. The swap commands are in DEPLOY.md step 2.
- Open BOTH firewall layers (step 6). Oracle Linux blocks 80/443 by default at the instance level.
- Cloudflare free proxy has a ~100s request timeout — fine for dmflow's fast handlers.

## Start here
1. `grep ^ID= /etc/os-release` and `free -h` → pick OS-specific commands + decide on swap.
2. Follow `deploy/DEPLOY.md` from step 1 onward.
Report progress and any errors back; the user is coordinating with the Mac-side session too.
