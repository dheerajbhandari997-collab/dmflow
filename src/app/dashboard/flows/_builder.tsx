"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ReactFlow, ReactFlowProvider, Background, Controls, MiniMap,
  addEdge, useNodesState, useEdgesState, Handle, Position,
  type Node, type Edge, type Connection, type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { saveFlow } from "./actions";
import { CardsEditor, fromPayload, toPayload, type Card, type CardPayload } from "./_cards-editor";
import type { MediaItem } from "@/lib/media";

type Kind = "trigger" | "sendDM" | "delay" | "publicReply" | "condition" | "end";
type Cfg = Record<string, unknown>;
type NodeData = { kind: Kind; label: string; config: Cfg };

const KIND: Record<Kind, { label: string; color: string; icon: string; hint: string }> = {
  trigger:     { label: "Trigger",       color: "#6a5cff", icon: "⚡", hint: "When someone comments" },
  sendDM:      { label: "Send DM",       color: "#ec4899", icon: "✉", hint: "Send a direct message" },
  delay:       { label: "Wait",          color: "#f59e0b", icon: "⏱", hint: "Pause before next step" },
  publicReply: { label: "Public reply",  color: "#10b981", icon: "💬", hint: "Reply on the comment" },
  condition:   { label: "Condition",     color: "#8b5cf6", icon: "⑂", hint: "Branch the flow" },
  end:         { label: "End",           color: "#6b6986", icon: "■", hint: "Stop" },
};

function FlowNode({ data, selected }: NodeProps) {
  const d = data as NodeData;
  const k = KIND[d.kind];
  const cards = (d.config.cards as CardPayload[] | undefined) ?? [];
  const summary =
    d.kind === "trigger" ? ((d.config.keywords as string) || "any comment") + (d.config.scope === "specific" ? " · specific post" : "")
    : d.kind === "sendDM" ? (cards[0]?.title || (cards.length ? `${cards.length} card${cards.length > 1 ? "s" : ""}` : "Empty — click to edit"))
    : d.kind === "delay" ? `${(d.config.hours as string) || "12"}h`
    : d.kind === "publicReply" ? ((d.config.text as string) || "—")
    : d.kind === "condition" ? ((d.config.label as string) || "if…")
    : "";
  return (
    <div className={`w-52 rounded-xl border bg-surface shadow-md transition-shadow ${selected ? "border-accent ring-2 ring-accent/30" : "border-border"}`}>
      {d.kind !== "trigger" && <Handle type="target" position={Position.Top} className="!h-2.5 !w-2.5 !bg-dim !border-surface" />}
      <div className="flex items-center gap-2 rounded-t-xl px-3 py-2" style={{ background: `${k.color}14` }}>
        <span className="flex h-6 w-6 items-center justify-center rounded-md text-sm text-white" style={{ background: k.color }}>{k.icon}</span>
        <span className="text-sm font-semibold" style={{ color: k.color }}>{k.label}</span>
      </div>
      <div className="px-3 py-2 text-xs text-dim line-clamp-2">{summary}</div>
      {d.kind !== "end" && <Handle type="source" position={Position.Bottom} className="!h-2.5 !w-2.5 !bg-accent !border-surface" />}
    </div>
  );
}

const nodeTypes = { flow: FlowNode };

function Builder({ id, initialName, initialGraph, initialStatus, media }: { id: string; initialName: string; initialGraph: { nodes: Node[]; edges: Edge[] }; initialStatus: string; media: MediaItem[] }) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialGraph.nodes ?? []);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialGraph.edges ?? []);
  const [name, setName] = useState(initialName);
  const [status, setStatus] = useState(initialStatus);
  const [selId, setSelId] = useState<string | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [colorMode, setColorMode] = useState<"light" | "dark">("light");
  useEffect(() => setColorMode(document.documentElement.classList.contains("dark") ? "dark" : "light"), []);

  const onConnect = useCallback((c: Connection) => setEdges((eds) => addEdge({ ...c, animated: true }, eds)), [setEdges]);

  const addNode = (kind: Kind) => {
    const nid = `${kind}_${Date.now()}`;
    setNodes((nds) => [...nds, {
      id: nid, type: "flow", position: { x: 240 + Math.random() * 80, y: 80 + nds.length * 90 },
      data: { kind, label: KIND[kind].label, config: {} },
    }]);
    setSelId(nid);
  };

  const sel = nodes.find((n) => n.id === selId);
  const updateConfig = (key: string, val: unknown) =>
    setNodes((nds) => nds.map((n) => n.id === selId ? { ...n, data: { ...n.data, config: { ...(n.data as NodeData).config, [key]: val } } } : n));
  const deleteSel = () => { setNodes((nds) => nds.filter((n) => n.id !== selId)); setEdges((eds) => eds.filter((e) => e.source !== selId && e.target !== selId)); setSelId(null); };

  async function save(nextStatus?: string) {
    setSaving("saving");
    const fd = new FormData();
    fd.set("id", id); fd.set("name", name); fd.set("status", nextStatus ?? status);
    fd.set("graph", JSON.stringify({ nodes, edges }));
    await saveFlow(fd);
    if (nextStatus) setStatus(nextStatus);
    setSaving("saved");
    setTimeout(() => setSaving("idle"), 1500);
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col md:h-screen">
      {/* top bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface/80 px-4 py-2.5 backdrop-blur">
        <a href="/dashboard/flows" className="text-sm text-dim hover:text-text">← Flows</a>
        <input value={name} onChange={(e) => setName(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none sm:max-w-xs" />
        <span className={`pill ${status === "active" ? "bg-success/15 text-success" : "bg-surface-2 text-dim"}`}>{status}</span>
        <button onClick={() => save()} className="btn btn-ghost px-3 py-1.5 text-xs">{saving === "saving" ? "Saving…" : saving === "saved" ? "Saved ✓" : "Save"}</button>
        <button onClick={() => save(status === "active" ? "paused" : "active")} className="btn btn-primary px-3 py-1.5 text-xs">{status === "active" ? "Pause" : "Activate"}</button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* palette */}
        <div className="hidden w-44 flex-none border-r border-border bg-surface/60 p-3 sm:block">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-dim">Add step</div>
          <div className="space-y-1.5">
            {(Object.keys(KIND) as Kind[]).filter((k) => k !== "trigger").map((k) => (
              <button key={k} onClick={() => addNode(k)} className="flex w-full items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-left text-xs font-medium transition-colors hover:border-accent hover:bg-surface-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md text-white" style={{ background: KIND[k].color }}>{KIND[k].icon}</span>
                {KIND[k].label}
              </button>
            ))}
            {!nodes.some((n) => (n.data as NodeData).kind === "trigger") && (
              <button onClick={() => addNode("trigger")} className="mt-2 flex w-full items-center gap-2 rounded-lg border border-accent/40 bg-accent/10 px-2.5 py-2 text-left text-xs font-semibold text-accent">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent text-white">⚡</span> Add trigger
              </button>
            )}
          </div>
        </div>

        {/* canvas */}
        <div className="relative flex-1">
          <ReactFlow
            nodes={nodes} edges={edges} nodeTypes={nodeTypes}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
            onNodeClick={(_, n) => setSelId(n.id)} onPaneClick={() => setSelId(null)}
            fitView colorMode={colorMode} proOptions={{ hideAttribution: true }}
          >
            <Background gap={18} color="var(--color-border)" />
            <Controls className="!shadow-md" />
            <MiniMap pannable className="!hidden md:!block" maskColor="rgba(0,0,0,0.06)" />
          </ReactFlow>
          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center text-sm text-dim">
              <div>Start by adding a <b className="text-accent">Trigger</b> from the left,<br />then connect steps to build your flow.</div>
            </div>
          )}
        </div>

        {/* config panel */}
        {sel && (
          <div className="flex w-80 flex-none flex-col border-l border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-semibold">{KIND[(sel.data as NodeData).kind].label}</span>
              <div className="flex items-center gap-2">
                <button onClick={deleteSel} className="text-xs text-danger hover:underline">Delete</button>
                <button onClick={() => setSelId(null)} className="text-dim hover:text-text">✕</button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <NodeConfig kind={(sel.data as NodeData).kind} config={(sel.data as NodeData).config} onChange={updateConfig} media={media} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NodeConfig({ kind, config, onChange, media }: { kind: Kind; config: Cfg; onChange: (k: string, v: unknown) => void; media: MediaItem[] }) {
  const s = (k: string) => (config[k] as string) ?? "";

  if (kind === "trigger") {
    const scope = s("scope") || "any";
    return (
      <div className="space-y-4">
        <div>
          <label className="label">When someone comments on</label>
          <div className="grid grid-cols-2 gap-2">
            {[["any", "Any post"], ["specific", "A specific post"]].map(([v, lbl]) => (
              <button key={v} type="button" onClick={() => onChange("scope", v)}
                className={`rounded-lg border p-2 text-xs ${scope === v ? "border-accent bg-accent/10 text-accent" : "border-border hover:bg-surface-2"}`}>{lbl}</button>
            ))}
          </div>
          {scope === "specific" && (
            <div className="mt-2 grid max-h-44 grid-cols-3 gap-1.5 overflow-y-auto">
              {media.map((m) => (
                <button key={m.id} type="button" onClick={() => onChange("mediaId", m.id)}
                  className={`relative aspect-square overflow-hidden rounded-md border-2 ${config.mediaId === m.id ? "border-accent" : "border-transparent hover:border-border"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.imageUrl ? <img src={m.imageUrl} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-[8px] text-dim">{m.mediaType}</span>}
                </button>
              ))}
              {media.length === 0 && <p className="col-span-3 text-xs text-dim">No posts found.</p>}
            </div>
          )}
        </div>
        <div>
          <label className="label">Comment contains (comma-separated)</label>
          <input className="input" placeholder="order, link, price" value={s("keywords")} onChange={(e) => onChange("keywords", e.target.value)} />
          <p className="mt-1 text-xs text-dim">Leave empty to trigger on any comment.</p>
        </div>
      </div>
    );
  }

  if (kind === "sendDM") {
    const cards = fromPayload(config.cards as CardPayload[] | undefined);
    return (
      <div>
        <label className="label">DM content — cards &amp; buttons</label>
        <CardsEditor cards={cards} onChange={(c: Card[]) => onChange("cards", toPayload(c))} />
      </div>
    );
  }

  if (kind === "delay") return (
    <div><label className="label">Wait (hours)</label>
      <input type="number" min={1} className="input" placeholder="12" value={s("hours")} onChange={(e) => onChange("hours", e.target.value)} />
      <p className="mt-2 text-xs text-dim">Pause before the next step (e.g. a follow-up DM).</p></div>
  );
  if (kind === "publicReply") return (
    <div><label className="label">Public reply text</label>
      <input className="input" placeholder="Sent you a DM! 💬" value={s("text")} onChange={(e) => onChange("text", e.target.value)} />
      <p className="mt-2 text-xs text-dim">Posted as a public comment reply.</p></div>
  );
  if (kind === "condition") return (
    <div><label className="label">Condition label</label>
      <input className="input" placeholder="Clicked link?" value={s("label")} onChange={(e) => onChange("label", e.target.value)} />
      <p className="mt-2 text-xs text-dim">Connect two branches for yes/no paths.</p></div>
  );
  return <p className="text-xs text-dim">No settings.</p>;
}

export function FlowBuilder(props: { id: string; initialName: string; initialGraph: { nodes: Node[]; edges: Edge[] }; initialStatus: string; media: MediaItem[] }) {
  return <ReactFlowProvider><Builder {...props} /></ReactFlowProvider>;
}
