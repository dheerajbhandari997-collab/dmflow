"use client";

import { runOnExisting } from "./actions";

export function RunButton({ id }: { id: string }) {
  return (
    <form
      action={runOnExisting}
      onSubmit={(e) => {
        if (!confirm("Run this on existing comments (last 7 days)?\nMatching commenters who haven't been DMed yet will get the DM.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="btn btn-ghost px-3 py-1.5 text-xs">Run on past comments</button>
    </form>
  );
}
