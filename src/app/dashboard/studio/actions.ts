"use server";

import { requireOrg } from "@/lib/auth";
import { generateStudioContent, type StudioOutput } from "@/lib/studio";

export async function generate(input: { topic: string; audience?: string; tone?: string }):
  Promise<{ ok: true; data: StudioOutput } | { ok: false; error: string }> {
  await requireOrg();
  if (!input.topic?.trim()) return { ok: false, error: "Enter a topic or product first." };
  try {
    return { ok: true, data: await generateStudioContent(input) };
  } catch (e) {
    return { ok: false, error: String(e).slice(0, 200) };
  }
}
