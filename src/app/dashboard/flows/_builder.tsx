"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ReactFlow, ReactFlowProvider, Background, Controls, MiniMap,
  addEdge, useNodesState, useEdgesState, Handle, Position,
  type Node, type Edge, type Connection, type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { saveFlow } from "./actions";

type Kind = "trigger" | "sendDM" | "delay" | "publicReply" | "condition" | "end";
type NodeData = { kind: Kind; label: string; config: Record<string, string> };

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
  const summary =
    d.kind === "trigger" ? (d.config.keywords || "any comment")
    : d.kind === "sendDM" ? (d.config.message || "—")
    : d.kind === "delay" ? `${d.config.hours || "12"}h`
    : d.kind === "publicReply" ? (d.config.text || "—")
    : d.kind === "condition" ? (d.config.label || "if…")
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

function Builder({ id, initialName, initialGraph, initialStatus }: { id: string; initialName: string; initialGraph: { nodes: Node[]; edges: Edge[] }; initialStatus: string }) {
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
  const updateConfig = (key: string, val: string) =>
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
          <div className="w-64 flex-none border-l border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">{KIND[(sel.data as NodeData).kind].label}</span>
              <button onClick={deleteSel} className="text-xs text-danger hover:underline">Delete</button>
            </div>
            <NodeConfig kind={(sel.data as NodeData).kind} config={(sel.data as NodeData).config} onChange={updateConfig} />
          </div>
        )}
      </div>
    </div>
  );
}

function NodeConfig({ kind, config, onChange }: { kind: Kind; config: Record<string, string>; onChange: (k: string, v: string) => void }) {
  if (kind === "trigger") return (
    <div><label className="label">Keywords (comma-separated)</label>
      <input className="input" placeholder="order, link, price" value={config.keywords ?? ""} onChange={(e) => onChange("keywords", e.target.value)} />
      <p className="mt-2 text-xs text-dim">Leave empty to trigger on any comment.</p></div>
  );
  if (kind === "sendDM") return (
    <div><label className="label">Message</label>
      <textarea rows={4} className="input" placeholder="Hey! Here's your link 👇" value={config.message ?? ""} onChange={(e) => onChange("message", e.target.value)} /></div>
  );
  if (kind === "delay") return (
    <div><label className="label">Wait (hours)</label>
      <input type="number" min={1} className="input" placeholder="12" value={config.hours ?? ""} onChange={(e) => onChange("hours", e.target.value)} /></div>
  );
  if (kind === "publicReply") return (
    <div><label className="label">Public reply text</label>
      <input className="input" placeholder="Sent you a DM! 💬" value={config.text ?? ""} onChange={(e) => onChange("text", e.target.value)} /></div>
  );
  if (kind === "condition") return (
    <div><label className="label">Condition label</label>
      <input className="input" placeholder="Clicked link?" value={config.label ?? ""} onChange={(e) => onChange("label", e.target.value)} />
      <p className="mt-2 text-xs text-dim">Connect two branches from this node for yes/no paths.</p></div>
  );
  return <p className="text-xs text-dim">No settings.</p>;
}

export function FlowBuilder(props: { id: string; initialName: string; initialGraph: { nodes: Node[]; edges: Edge[] }; initialStatus: string }) {
  return <ReactFlowProvider><Builder {...props} /></ReactFlowProvider>;
}
