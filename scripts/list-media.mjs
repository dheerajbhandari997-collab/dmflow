// One-off helper: list connected accounts' recent media (id + permalink) so you
// can grab a media ID for a "specific post" automation. Run: node scripts/list-media.mjs
import { readFileSync } from "node:fs";
import crypto from "node:crypto";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

function decrypt(payload) {
  const [iv, tag, data] = payload.split(":");
  const d = crypto.createDecipheriv("aes-256-gcm", Buffer.from(env.APP_ENCRYPTION_KEY, "base64"), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}

const headers = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
const accounts = await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/instagram_accounts?select=username,access_token_enc`, { headers })).json();

for (const a of accounts) {
  console.log(`\n@${a.username}:`);
  try {
    const token = decrypt(a.access_token_enc);
    const res = await fetch(`https://graph.instagram.com/v24.0/me/media?fields=id,permalink,media_type,caption&access_token=${encodeURIComponent(token)}`);
    const json = await res.json();
    if (json.error) { console.log("  error:", JSON.stringify(json.error)); continue; }
    for (const m of json.data ?? []) {
      const cap = (m.caption ?? "").replace(/\s+/g, " ").slice(0, 40);
      console.log(`  id=${m.id}  [${m.media_type}]  ${m.permalink}  ${cap}`);
    }
    if (!json.data?.length) console.log("  (no media found)");
  } catch (e) {
    console.log("  failed:", String(e));
  }
}
