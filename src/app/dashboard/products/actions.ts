"use server";

import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

function parse(formData: FormData) {
  const priceRaw = String(formData.get("price") || "").trim();
  const stockRaw = String(formData.get("stock") || "").trim();
  return {
    name: String(formData.get("name") || "").trim(),
    price: priceRaw ? Number(priceRaw) : null,
    variants: String(formData.get("variants") || "").trim() || null,
    stock: stockRaw ? Number(stockRaw) : null,
    in_stock: formData.get("in_stock") === "on",
    description: String(formData.get("description") || "").trim() || null,
  };
}

export async function createProduct(formData: FormData) {
  const org = await requireOrg();
  const p = parse(formData);
  if (!p.name) return;
  const supabase = await createClient();
  await supabase.from("products").insert({ org_id: org.id, ...p });
  revalidatePath("/dashboard/products");
}

export async function updateProduct(formData: FormData) {
  await requireOrg();
  const id = String(formData.get("id"));
  const p = parse(formData);
  const supabase = await createClient();
  await supabase.from("products").update({ ...p, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/dashboard/products");
}

export async function deleteProduct(formData: FormData) {
  await requireOrg();
  const supabase = await createClient();
  await supabase.from("products").delete().eq("id", String(formData.get("id")));
  revalidatePath("/dashboard/products");
}
