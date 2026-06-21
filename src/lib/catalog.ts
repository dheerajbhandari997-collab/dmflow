import type { createAdminClient } from "./supabase/admin";

type ProductRow = {
  name: string; price: number | null; currency: string; variants: string | null;
  stock: number | null; in_stock: boolean; description: string | null;
};

// Build a compact, accurate catalog string for the AI prompt from the org's
// active products. Stock-aware so the AI never suggests an unavailable item.
export async function buildCatalogText(admin: ReturnType<typeof createAdminClient>, orgId: string): Promise<string> {
  const { data } = await admin
    .from("products")
    .select("name, price, currency, variants, stock, in_stock, description")
    .eq("org_id", orgId)
    .eq("active", true)
    .order("created_at", { ascending: true });
  const rows = (data ?? []) as ProductRow[];
  if (!rows.length) return "";

  return rows
    .map((p) => {
      const price = p.price != null ? ` — ${p.currency}${p.price}` : "";
      const variants = p.variants ? ` (${p.variants})` : "";
      const avail = p.in_stock && (p.stock == null || p.stock > 0) ? "In stock" : "OUT OF STOCK";
      const stockNote = p.stock != null && p.in_stock ? ` (${p.stock} left)` : "";
      const desc = p.description ? ` — ${p.description}` : "";
      return `• ${p.name}${variants}${price} — ${avail}${stockNote}${desc}`;
    })
    .join("\n");
}
