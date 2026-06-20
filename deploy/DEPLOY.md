# dmflow — OCI Always-Free deployment runbook (Vercel → OCI cutover)

Move the live Next.js 16 app from Vercel to an Oracle Cloud Always-Free VM, keeping the
**same domain `app.douyinshop.in`** behind **Cloudflare (orange-cloud) + Origin Certificate**.
Supabase + Inngest stay hosted. Because the domain is unchanged, **no webhook/OAuth URLs change.**

Cutover = build everything on the VM, install the origin cert, then flip ONE Cloudflare DNS
record from `CNAME → Vercel` to `A → <VM IP>` (proxied). Vercel stays as instant rollback.

> **Run these on the OCI box** (your VSCode remote session). Host = `app.douyinshop.in`.

---

## 0. Detect the OS

```bash
grep ^ID= /etc/os-release
```
- `ol` / `rhel` → `sudo dnf`, `firewalld`, nginx config in `/etc/nginx/conf.d/`
- `ubuntu` / `debian` → `sudo apt`, `ufw`, nginx config in `/etc/nginx/sites-available/`

## 1. System deps (Node 20 LTS, git, nginx, pm2 — NO certbot)

**Oracle Linux / RHEL:**
```bash
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs git nginx
sudo npm i -g pm2
```
**Ubuntu / Debian:**
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt-get install -y nodejs git nginx
sudo npm i -g pm2
```
Verify: `node -v` (>= 20), `nginx -v`, `pm2 -v`.

## 2. Clone + build

```bash
cd ~
git clone https://github.com/dheerajbhandari997-collab/dmflow.git
cd dmflow
npm ci

# Real secrets — copy from Vercel's env (Vercel dashboard → Settings → Environment Variables).
cp .env.local.example .env.local
nano .env.local
#   Fill EVERY key with the SAME values currently in Vercel.
#   NEXT_PUBLIC_APP_URL=https://app.douyinshop.in   (unchanged)

npm run build
```
> **ARM (Ampere A1) build OOM?** Add swap first:
> ```bash
> sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
> echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
> ```

## 3. Run under pm2

```bash
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup        # run the command it prints (survive reboot)
curl -I http://127.0.0.1:3000   # expect 200/307
```

## 4. Install the Cloudflare Origin Certificate

In **Cloudflare dashboard → SSL/TLS → Origin Server → Create Certificate**
(hostnames `app.douyinshop.in` + `*.douyinshop.in`, 15-yr). Copy the cert + key, then on the VM:
```bash
sudo mkdir -p /etc/ssl/cloudflare
sudo nano /etc/ssl/cloudflare/origin.pem   # paste the certificate
sudo nano /etc/ssl/cloudflare/origin.key   # paste the private key
sudo chmod 600 /etc/ssl/cloudflare/origin.key
```

## 5. nginx reverse proxy

```bash
# Oracle Linux/RHEL:
sudo cp deploy/nginx-dmflow.conf /etc/nginx/conf.d/dmflow.conf
# Ubuntu: copy to /etc/nginx/sites-available/dmflow and symlink into sites-enabled/
sudo nginx -t && sudo systemctl enable --now nginx && sudo systemctl reload nginx
```

## 6. Open the firewalls  ⚠️ #1 OCI gotcha (TWO layers)

**(a) Instance firewall** — Oracle Linux blocks all but SSH by default:
```bash
# firewalld (Oracle Linux/RHEL):
sudo firewall-cmd --permanent --add-service=http --add-service=https
sudo firewall-cmd --reload
# ufw (Ubuntu):  sudo ufw allow 80,443/tcp && sudo ufw reload
```
**(b) VCN Security List / NSG** (OCI Console, not on the box): subnet → Security List →
add Ingress `0.0.0.0/0` TCP **80** and **443**.

> Hardening (optional, recommended): since only Cloudflare should reach the origin, later
> restrict 80/443 to Cloudflare's IP ranges (https://www.cloudflare.com/ips/) instead of 0.0.0.0/0.

## 7. Pre-cutover validation (while DNS still points at Vercel)

Test the VM directly without touching DNS — add a temporary hosts entry on your **laptop**:
```
140.245.12.107  app.douyinshop.in
```
Browse https://app.douyinshop.in — you'll hit the VM (cert is CF-origin, so use a CF-trusted
path or accept the warning; the point is to confirm the app renders + logs in). Remove the
hosts line when done. Fix anything broken BEFORE the real cutover.

## 8. Cutover (Cloudflare DNS)

1. Cloudflare → SSL/TLS → Overview → set mode to **Full (strict)**. Enable **Always Use HTTPS**.
2. Cloudflare → DNS → edit the `app` record:
   - Change **CNAME → cname.vercel-dns.com**  to  **A → `140.245.12.107`**
   - Proxy status: **Proxied (orange cloud)**  ← hides VM IP, enables edge TLS
   - TTL stays Auto/300.
3. Propagation is near-instant for proxied records. Verify:
   ```bash
   curl -I https://app.douyinshop.in            # 200, served via the VM now
   curl -sI https://app.douyinshop.in | grep -i server   # 'cloudflare'
   ```
4. Smoke test the live app: log in, trigger an Instagram webhook event, a test payment,
   and confirm Inngest functions still fire.

**Rollback (any time):** flip the `app` record back to `CNAME → cname.vercel-dns.com`. Vercel
is untouched and resumes instantly.

## 9. Post-cutover

- **Inngest**: URL unchanged, but re-sync the app in the Inngest dashboard so it re-registers
  functions from the new origin (`https://app.douyinshop.in/api/inngest`).
- **Meta / Razorpay**: nothing to change — same URLs. Just confirm a live event succeeds.
- Leave Vercel deployment up ~48h as rollback, then remove the domain from the Vercel project.

## 10. Redeploy later
```bash
cd ~/dmflow && git pull && npm ci && npm run build && pm2 restart all
```
`pm2 restart all` covers BOTH the web app (`dmflow`) and the BullMQ worker
(`dmflow-worker`). The worker runs `node --env-file=.env.local --import tsx src/worker.ts`.

### Background jobs: Redis + BullMQ (self-hosted, replaces Inngest)
Job orchestration runs on a local **Redis** (`bind 127.0.0.1`, `appendonly yes`,
`maxmemory 2gb` / `noeviction`) + **BullMQ** worker on this box — no external job service.
Queues: `comment`, `postback`, `reminder` (12h delayed), `maintenance` (daily token refresh).
- Worker logs: `pm2 logs dmflow-worker`
- Queue depth: `redis-cli zcard bull:comment:completed` (or `:failed`, `llen bull:comment:wait`)
- Redis must be up before the worker: `sudo systemctl enable --now redis`

---

### ⚠️ Cloudflare free-proxy 100s timeout
CF free tier drops origin requests after ~100s (524 error). dmflow's Inngest/webhook handlers
should respond fast (Inngest runs steps out-of-band), so this is normally fine. If any route
legitimately runs long, keep it off the proxied path or return early + process async.

### Media → OCI Object Storage (keeps Supabase egress near zero — follow-up)
Supabase free = 5 GB egress/mo; OCI Always-Free Object Storage = 10 GB + 10 TB/mo egress.
Serve Instagram media from an OCI bucket instead of Supabase Storage.
