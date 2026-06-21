import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOrgMedia, type MediaItem } from "@/lib/media";
import { redirect } from "next/navigation";
import { FlowBuilder } from "../_builder";

export const dynamic = "force-dynamic";

export default async function FlowBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOrg();
  const { id } = await params;
  const supabase = await createClient();
  const { data: flow } = await supabase.from("flows").select("id, name, graph, status").eq("id", id).maybeSingle();
  if (!flow) redirect("/dashboard/flows");

  const graph = (flow.graph as { nodes: unknown[]; edges: unknown[] }) ?? { nodes: [], edges: [] };
  let media: MediaItem[] = [];
  try { media = await getOrgMedia(); } catch { /* optional */ }

  return (
    <div className="fixed inset-0 z-50 bg-bg">
      {/* @ts-expect-error graph nodes/edges are loosely typed from JSON */}
      <FlowBuilder id={flow.id} initialName={flow.name} initialGraph={graph} initialStatus={flow.status} media={media} />
    </div>
  );
}
