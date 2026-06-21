import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SubmitButton } from "@/app/_components/submit-button";
import { KpiCard } from "../_ui";
import { createProduct, updateProduct, deleteProduct } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Products · DMFlow" };

type Product = {
  id: string; name: string; price: number | null; currency: string;
  variants: string | null; stock: number | null; in_stock: boolean; description: string | null;
};

export default async function ProductsPage() {
  await requireOrg();
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, price, currency, variants, stock, in_stock, description")
    .order("created_at", { ascending: false });
  const products = (data ?? []) as Product[];
  const outOfStock = products.filter((p) => !p.in_stock || (p.stock != null && p.stock <= 0)).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-[28px]">Products</h1>
        <p className="mt-0.5 text-sm text-dim">Your catalog. The <b>AI Assistant</b> answers DMs from this — exact prices, real stock, accurate suggestions.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <KpiCard label="Products" value={products.length} />
        <KpiCard label="In stock" value={products.length - outOfStock} tone="text-success" />
        <KpiCard label="Out of stock" value={outOfStock} tone={outOfStock ? "text-danger" : undefined} />
      </div>

      {/* Add product */}
      <form action={createProduct} className="card space-y-3 p-5">
        <div className="text-sm font-semibold">Add a product</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="name" required className="input" placeholder="Product name (e.g. Matte Lipstick)" />
          <input name="price" type="number" step="0.01" className="input" placeholder="Price (e.g. 499)" />
          <input name="variants" className="input" placeholder="Variants (e.g. Ruby, Nude, Coral)" />
          <input name="stock" type="number" className="input" placeholder="Stock qty (optional)" />
        </div>
        <textarea name="description" rows={2} className="input" placeholder="Short description (optional)" />
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="in_stock" defaultChecked className="accent-[var(--color-accent)]" /> In stock</label>
          <SubmitButton className="btn btn-primary" pendingText="Adding…">+ Add product</SubmitButton>
        </div>
      </form>

      {/* List */}
      {products.length === 0 ? (
        <div className="card p-8 text-center text-sm text-dim">No products yet. Add your first above — then the AI can sell them in DMs.</div>
      ) : (
        <div className="space-y-3">
          {products.map((p) => {
            const oos = !p.in_stock || (p.stock != null && p.stock <= 0);
            return (
              <form key={p.id} action={updateProduct} className="card p-4">
                <input type="hidden" name="id" value={p.id} />
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                  <div className="grid flex-1 gap-2 sm:grid-cols-2">
                    <input name="name" defaultValue={p.name} className="input font-medium" />
                    <input name="price" type="number" step="0.01" defaultValue={p.price ?? ""} className="input" placeholder="Price" />
                    <input name="variants" defaultValue={p.variants ?? ""} className="input" placeholder="Variants" />
                    <input name="stock" type="number" defaultValue={p.stock ?? ""} className="input" placeholder="Stock qty" />
                    <textarea name="description" defaultValue={p.description ?? ""} rows={1} className="input sm:col-span-2" placeholder="Description" />
                  </div>
                  <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                    <span className={`pill ${oos ? "bg-danger/15 text-danger" : "bg-success/15 text-success"}`}>{oos ? "out of stock" : "in stock"}</span>
                    <label className="flex items-center gap-1.5 text-xs text-dim"><input type="checkbox" name="in_stock" defaultChecked={p.in_stock} className="accent-[var(--color-accent)]" /> available</label>
                    <SubmitButton className="btn btn-ghost px-3 py-1.5 text-xs" pendingText="Saving…">Save</SubmitButton>
                  </div>
                </div>
                <div className="mt-2 flex justify-end border-t border-border/60 pt-2">
                  <button formAction={deleteProduct} className="text-xs text-danger hover:underline">Delete</button>
                </div>
              </form>
            );
          })}
        </div>
      )}
    </div>
  );
}
