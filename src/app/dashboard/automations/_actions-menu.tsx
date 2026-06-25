"use client";

import { useState } from "react";
import { duplicateAutomation, toggleStatus, deleteAutomation } from "./actions";

export function AutomationActions({ id, status }: { id: string; status: "active" | "paused" }) {
  const [open, setOpen] = useState(false);
  const item = "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-surface-2";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="More actions"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none text-dim hover:bg-surface-2 hover:text-text"
      >
        ⋯
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-9 z-20 w-44 overflow-hidden rounded-xl border border-border bg-surface py-1 shadow-[var(--shadow-md)]">
            <form action={duplicateAutomation}>
              <input type="hidden" name="id" value={id} />
              <button type="submit" className={item}>⧉ Duplicate</button>
            </form>
            <form action={toggleStatus}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value={status} />
              <button type="submit" className={item}>{status === "active" ? "⏸ Pause" : "▶ Activate"}</button>
            </form>
            <div className="my-1 border-t border-border/60" />
            <form action={deleteAutomation} onSubmit={(e) => { if (!confirm("Delete this automation? This can't be undone.")) e.preventDefault(); }}>
              <input type="hidden" name="id" value={id} />
              <button type="submit" className={`${item} text-danger hover:bg-danger/10`}>🗑 Delete</button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
