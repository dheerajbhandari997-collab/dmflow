import { notFound } from "next/navigation";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOrgMedia } from "@/lib/media";
import { updateAutomation } from "../../actions";
import { AutomationForm, type AutomationDefaults } from "../../_form";

type Trigger = { media_scope: string; media_id: string | null; keyword_mode: string; keywords: string[] };
type Template = { body: string; buttons: { label: string; url: string }[]; public_reply_text: string | null; image_url: string | null };
type Row = {
  id: string;
  name: string;
  ig_account_id: string;
  triggers: Trigger[];
  dm_templates: Template[];
};

export default async function EditAutomationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireOrg();
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("automations")
    .select("id, name, ig_account_id, triggers(media_scope, media_id, keyword_mode, keywords), dm_templates(body, buttons, public_reply_text, image_url)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const a = data as unknown as Row;

  const { data: accounts } = await supabase.from("instagram_accounts").select("id, username, ig_user_id");
  const media = await getOrgMedia();

  const t = a.triggers?.[0];
  const tmpl = a.dm_templates?.[0];
  const defaults: AutomationDefaults = {
    id: a.id,
    name: a.name,
    ig_account_id: a.ig_account_id,
    media_scope: t?.media_scope,
    media_id: t?.media_id,
    keyword_mode: t?.keyword_mode,
    keywords: t?.keywords,
    body: tmpl?.body,
    buttons: tmpl?.buttons,
    public_reply_text: tmpl?.public_reply_text,
    image_url: tmpl?.image_url,
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-neutral-900">Edit automation</h1>
      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
      <AutomationForm action={updateAutomation} accounts={accounts ?? []} media={media} defaults={defaults} submitLabel="Save changes" />
    </div>
  );
}
