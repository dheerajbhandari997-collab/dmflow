# DMFlow

Instagram **comment-to-DM automation** SaaS. When someone comments on a reel/post (optionally
matching a keyword), they automatically get a DM with your link — built on Instagram's official
**Private Replies** API (compliant, not app-scripting).

## Stack
- **Next.js 16** (App Router, TypeScript) + Tailwind — dashboard, API routes, webhook receiver
- **Supabase** — Postgres + Auth + Row-Level Security (multi-tenant by `org_id`)
- **Inngest** — durable event engine for the comment→DM pipeline (Phase 2)
- **Instagram API with Instagram Login** (`graph.instagram.com`) — no Facebook Page required
- Token encryption: AES-256-GCM at rest

## Status
- ✅ Phase 0 — foundations: schema+RLS, auth (email+Google), org onboarding, dashboard shell
- 🚧 Phase 1 — connect Instagram (OAuth + token storage) + webhook receiver
- ⏳ Phase 2 — automation engine (comment→DM), Phase 3 analytics, Phase 4 billing+compliance

---

## Setup checklist (the accounts/keys you need)

> Code runs without these, but you need them to actually sign in, store data, and connect Instagram.

### 1. Supabase (free, no card)
1. Create a project at https://supabase.com
2. Project Settings → API → copy **Project URL**, **anon key**, **service_role key**
3. Apply the schema: run `supabase/migrations/0001_init.sql` in the SQL Editor
   (or `supabase db push` with the CLI linked to the project)
4. (Optional) Auth → Providers → enable **Google** for social login

### 2. Encryption key
```
openssl rand -base64 32     # paste into APP_ENCRYPTION_KEY
```

### 3. Meta / Instagram app (for Phase 1 live testing)
1. https://developers.facebook.com → create an app (type: **Business**)
2. Add **Instagram** product → use **Instagram API with Instagram Login**
3. Copy **Instagram App ID** + **Instagram App Secret**
4. Add OAuth redirect: `${NEXT_PUBLIC_APP_URL}/api/instagram/callback`
5. Webhooks → add callback `${NEXT_PUBLIC_APP_URL}/api/webhooks/instagram`, verify token =
   your `META_WEBHOOK_VERIFY_TOKEN`, subscribe to the **comments** field
6. You'll need an **Instagram Professional (Business/Creator)** account to test, and (for going
   live to other users) **App Review** for `instagram_business_manage_messages` + `..._comments`

### 4. Local env
```
cp .env.local.example .env.local   # fill in the values above
npm install
npm run dev                          # http://localhost:3000
```

For local webhook testing, expose your machine with a tunnel (e.g. `cloudflared tunnel --url http://localhost:3000`)
and use that HTTPS URL as `NEXT_PUBLIC_APP_URL` + the Meta webhook/redirect URLs.

## Project layout
- `src/app` — pages (landing, login, signup, onboarding, dashboard) + API routes
- `src/app/api/instagram/{connect,callback}` — OAuth flow
- `src/app/api/webhooks/instagram` — Meta webhook receiver (verify + store)
- `src/lib/instagram.ts` — Instagram Graph API client
- `src/lib/supabase/{client,server,admin,middleware}.ts` — Supabase clients
- `src/lib/crypto.ts` — token encryption
- `supabase/migrations` — database schema + RLS
