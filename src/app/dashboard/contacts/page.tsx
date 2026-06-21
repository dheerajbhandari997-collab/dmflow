import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { KpiCard } from "../_ui";
import { ContactsList, type Contact } from "./_list";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  await requireOrg();
  const supabase = await createClient();
  const { data } = await supabase
    .from("contacts")
    .select("id, username, commenter_id, opted_out, created_at")
    .order("created_at", { ascending: false })
    .limit(1000);
  const contacts = (data ?? []) as Contact[];

  const optedOut = contacts.filter((c) => c.opted_out).length;
  const new7 = contacts.filter((c) => Date.now() - new Date(c.created_at).getTime() < 7 * 86400000).length;

  return (
    <div>
      <h1 className="text-2xl font-bold">Contacts</h1>
      <p className="mt-0.5 text-sm text-dim">Everyone who triggered a DM from your automations.</p>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <KpiCard label="Total contacts" value={contacts.length.toLocaleString()} />
        <KpiCard label="New this week" value={new7} tone="text-success" />
        <KpiCard label="Opted out" value={optedOut} tone={optedOut ? "text-danger" : undefined} />
      </div>

      <ContactsList contacts={contacts} />
    </div>
  );
}
