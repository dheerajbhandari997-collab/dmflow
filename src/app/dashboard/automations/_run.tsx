"use client";

import { runOnExisting } from "./actions";
import { SubmitButton } from "@/app/_components/submit-button";

export function RunButton({ id }: { id: string }) {
  return (
    <form
      action={runOnExisting}
      onSubmit={(e) => {
        if (!confirm("Run this automation on existing comments (last 7 days)?\n\nMatching commenters who haven't been DMed yet will get the DM.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <SubmitButton className="btn btn-ghost px-3 py-1.5 text-xs" pendingText="Running…">Run now</SubmitButton>
    </form>
  );
}
