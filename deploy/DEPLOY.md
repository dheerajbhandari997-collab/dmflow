# dmflow — OCI Always-Free deployment runbook

Target: run the Next.js 16 app on an Oracle Cloud Always-Free VM behind nginx + Let's Encrypt,
under pm2. Supabase + Inngest stay hosted. **Run these on the OCI box** (your VSCode remote session).

> Replace `YOUR_DOMAIN` and `YOUR_USER` throughout. App listens on 127.0.0.1:3000; nginx fronts it.

---

## 0. Detect the OS (commands differ)

```bash
cat /etc/os-release | grep ^ID=
```
- `ol` / `rhel` → use `sudo dnf`, `firewalld`, nginx config in `/etc/nginx/conf.d/`
- `ubuntu` / `debian` → use `sudo apt`, `ufw`, nginx config in `/etc/nginx/sites-available/`

## 1. System deps

Node 20 LTS (NodeSource), git, nginx, certbot, pm2.

**Oracle Linux / RHEL:**
```bash
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs git nginx
sudo dnf install -y certbot python3-certbot-nginx
sudo npm i -g pm2
```

**Ubuntu / Debian:**
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt-get install -y nodejs git nginx certbot python3-certbot-nginx
sudo npm i -g pm2
```

Verify: `node -v` (>= 20), `nginx -v`, `pm2 -v`.

## 2. Clone + build

```bash
cd ~
git clone https://github.com/YOUR_GH/dmflow.git
cd dmflow
npm ci

# Create the REAL secrets file (NOT committed). Copy from example and fill in:
cp .env.local.example .env.local
nano .env.local   # paste real Supabase/Meta/Inngest/Razorpay values
#   set NEXT_PUBLIC_APP_URL=https://YOUR_DOMAIN

npm run build
```

> ARM (Ampere A1) note: build can be memory-hungry. If the build is OOM-killed,
> add swap first:
> ```bash
> sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
> echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
> ```

## 3. Run under pm2

```bash
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup    # run the command it prints, to survive reboot
curl -I http://127.0.0.1:3000   # expect 200/307
```

## 4. nginx reverse proxy

```bash
# Oracle Linux/RHEL:
sudo cp deploy/nginx-dmflow.conf /etc/nginx/conf.d/dmflow.conf
sudo sed -i 's/YOUR_DOMAIN/your.actual.domain/' /etc/nginx/conf.d/dmflow.conf
# Ubuntu: copy to sites-available + symlink to sites-enabled, then:
sudo nginx -t && sudo systemctl enable --now nginx && sudo systemctl reload nginx
```

## 5. Open BOTH firewalls  ⚠️ the #1 OCI gotcha

**(a) Instance firewall** — Oracle Linux blocks everything but SSH by default:
```bash
# firewalld (Oracle Linux/RHEL):
sudo firewall-cmd --permanent --add-service=http --add-service=https
sudo firewall-cmd --reload
# ufw (Ubuntu):  sudo ufw allow 80,443/tcp && sudo ufw reload
```

**(b) VCN Security List / NSG** — in the OCI Console (this is NOT on the box):
- VCN → your subnet → Security List → add Ingress rules:
  - Source `0.0.0.0/0`, TCP, dest port **80**
  - Source `0.0.0.0/0`, TCP, dest port **443**

Test from your laptop: `curl -I http://YOUR_DOMAIN` should now reach nginx.

## 6. Domain + TLS

Point DNS first: an **A record** `YOUR_DOMAIN -> <VM public IP>` (get IP from OCI console).
Wait for it to resolve (`dig +short YOUR_DOMAIN`), then:
```bash
sudo certbot --nginx -d YOUR_DOMAIN
```
certbot edits the nginx config to add 443 + auto-redirect, and sets up renewal.
Verify: `curl -I https://YOUR_DOMAIN` → 200, and renewal timer `systemctl status certbot.timer`.

## 7. Rewire external services to the new HTTPS URL

These live in dashboards / `.env.local`, not in code:

- **.env.local** → `NEXT_PUBLIC_APP_URL=https://YOUR_DOMAIN`, then `pm2 restart dmflow`.
- **Meta App dashboard** → Webhooks: callback URL `https://YOUR_DOMAIN/api/webhooks/instagram`,
  verify token = `META_WEBHOOK_VERIFY_TOKEN`. Re-trigger the verification handshake.
- **Meta** → Instagram OAuth valid redirect URI: `https://YOUR_DOMAIN/api/instagram/callback`
  (and Supabase auth callback `https://YOUR_DOMAIN/auth/callback` if used).
- **Razorpay dashboard** → webhook URL to the new domain (whatever route handles it).
- **Inngest** → app URL / sync `https://YOUR_DOMAIN/api/inngest` (re-sync after deploy).

## 8. Redeploy later

```bash
cd ~/dmflow && git pull && npm ci && npm run build && pm2 restart dmflow
```

## Media → OCI Object Storage (keeps Supabase egress near zero)
Supabase free tier = 5 GB egress/mo. OCI Always-Free Object Storage = 10 GB + 10 TB/mo egress.
Store/serve Instagram media from an OCI bucket instead of Supabase Storage. (Follow-up task.)
