"use client";

import { useMemo, useState } from "react";

export type Contact = {
  id: string;
  username: string | null;
  commenter_id: string;
  opted_out: boolean;
  created_at: string;
};

const avatarGradient = "linear-gradient(135deg,#8b7cff,#e879f9)";

export function ContactsList({ contacts }: { contacts: Contact[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "opted_out">("all");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return contacts.filter((c) => {
      if (filter === "active" && c.opted_out) return false;
      if (filter === "opted_out" && !c.opted_out) return false;
      if (!needle) return true;
      return (c.username ?? "").toLowerCase().includes(needle) || c.commenter_id.includes(needle);
    });
  }, [contacts, q, filter]);

  return (
    <div className="mt-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-dim">
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3-3" strokeLinecap="round" />
          </svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by username or ID…" className="input pl-9" />
        </div>
        <div className="flex gap-1 rounded-xl border border-border bg-surface-2 p-1 text-xs">
          {([["all", "All"], ["active", "Active"], ["opted_out", "Opted out"]] as const).map(([v, lbl]) => (
            <button key={v} onClick={() => setFilter(v)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${filter === v ? "bg-surface text-text shadow-sm" : "text-dim hover:text-text"}`}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="card mt-4 divide-y divide-border">
        {shown.length === 0 && (
          <div className="p-8 text-center text-sm text-dim">{q || filter !== "all" ? "No contacts match." : "No contacts yet."}</div>
        )}
        {shown.map((c) => {
          const name = c.username ?? c.commenter_id;
          return (
            <div key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-sm font-semibold text-white" style={{ background: avatarGradient }}>
                  {name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">@{name}</div>
                  <div className="text-xs text-dim">Added {new Date(c.created_at).toLocaleDateString()}</div>
                </div>
              </div>
              {c.opted_out
                ? <span className="pill flex-none bg-danger/15 text-danger">opted out</span>
                : <span className="pill flex-none bg-success/15 text-success">active</span>}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs text-dim">{shown.length} of {contacts.length} contacts</p>
    </div>
  );
}
