import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Contact = {
  id: string;
  username: string | null;
  commenter_id: string;
  opted_out: boolean;
  created_at: string;
};

export default async function ContactsPage() {
  await requireOrg();
  const supabase = await createClient();
  const { data } = await supabase
    .from("contacts")
    .select("id, username, commenter_id, opted_out, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  const contacts = (data ?? []) as Contact[];

  return (
    <div>
      <h1 className="text-2xl font-bold">Contacts</h1>
      <p className="mt-1 text-sm text-dim">People who triggered a DM. {contacts.length} shown.</p>

      <div className="card mt-6 divide-y divide-border">
        {contacts.length === 0 && <div className="p-8 text-center text-sm text-dim">No contacts yet.</div>}
        {contacts.map((c) => (
          <div key={c.id} className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="h-8 w-8 rounded-full" style={{ background: "linear-gradient(135deg,#8b7cff,#e879f9)" }} />
              <div>
                <div className="text-sm font-medium">@{c.username ?? c.commenter_id}</div>
                <div className="text-xs text-dim">{new Date(c.created_at).toLocaleDateString()}</div>
              </div>
            </div>
            {c.opted_out && <span className="pill bg-danger/15 text-danger">opted out</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
