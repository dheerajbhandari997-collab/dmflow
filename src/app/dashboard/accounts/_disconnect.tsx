"use client";

import { disconnectAccount } from "./actions";

export function DisconnectButton({ id, username }: { id: string; username: string }) {
  return (
    <form
      action={disconnectAccount}
      onSubmit={(e) => {
        if (!confirm(`Disconnect @${username}?\nThis removes the account and its automations.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="rounded-lg px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10">
        Disconnect
      </button>
    </form>
  );
}
