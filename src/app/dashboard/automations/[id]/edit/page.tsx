import { notFound } from "next/navigation";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOrgMedia } from "@/lib/media";
import { updateAutomation } from "../../actions";
import { AutomationForm, type AutomationDefaults } from "../../_form";

type Trigger = { media_scope: string; media_id: string | null; media_ids?: string[] | null; keyword_mode: string; keywords: string[]; negative_keywords?: string[] | null; sort?: number | null };
type Button = { label: string; url?: string; reply?: string };
type Card = { title?: string; image_url?: string | null; buttons?: Button[] };
type Template = {
  body: string;
  buttons: Button[];
  public_reply_text: string | null;
  fallback_reply?: string | null;
  image_url?: string | null;
  cards?: Card[] | null;
  opening_message?: string | null;
  opening_button?: string | null;
  sort?: number | null;
};
type Row = {
  id: string;
  name: string;
  ig_account_id: string;
  triggers: Trigger[];
  dm_templates: Template[];
};
type SupabaseError = { code?: string; message?: string } | null;

function missingOptionalTemplateColumn(error: SupabaseError) {
  return error?.code === "42703";
}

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

  const withOpening = await supabase
    .from("automations")
    .select("id, name, ig_account_id, triggers(media_scope, media_id, media_ids, keyword_mode, keywords, negative_keywords, sort), dm_templates(body, buttons, public_reply_text, fallback_reply, image_url, cards, opening_message, opening_button, sort)")
    .eq("id", id)
    .maybeSingle();
  let data: unknown = withOpening.data;
  let loadError: SupabaseError = withOpening.error;
  if (missingOptionalTemplateColumn(loadError)) {
    const withCards = await supabase
      .from("automations")
      .select("id, name, ig_account_id, triggers(media_scope, media_id, keyword_mode, keywords), dm_templates(body, buttons, public_reply_text, image_url, cards)")
      .eq("id", id)
      .maybeSingle();
    data = withCards.data;
    loadError = withCards.error;
  }
  if (missingOptionalTemplateColumn(loadError)) {
    const withoutCards = await supabase
      .from("automations")
      .select("id, name, ig_account_id, triggers(media_scope, media_id, keyword_mode, keywords), dm_templates(body, buttons, public_reply_text, image_url)")
      .eq("id", id)
      .maybeSingle();
    data = withoutCards.data;
    loadError = withoutCards.error;
  }
  if (missingOptionalTemplateColumn(loadError)) {
    const base = await supabase
      .from("automations")
      .select("id, name, ig_account_id, triggers(media_scope, media_id, keyword_mode, keywords), dm_templates(body, buttons, public_reply_text)")
      .eq("id", id)
      .maybeSingle();
    data = base.data;
    loadError = base.error;
  }
  if (loadError) throw new Error(loadError.message);
  if (!data) notFound();
  const a = data as unknown as Row;

  const { data: accounts } = await supabase.from("instagram_accounts").select("id, username, ig_user_id");
  const media = await getOrgMedia();

  // Primary rule = sort 0; extra rules = sort ≥ 1, paired trigger ↔ template by sort.
  const sortOf = (x: { sort?: number | null }) => x.sort ?? 0;
  const t = a.triggers?.find((x) => sortOf(x) === 0) ?? a.triggers?.[0];
  const tmpl = a.dm_templates?.find((x) => sortOf(x) === 0) ?? a.dm_templates?.[0];
  const cards = tmpl?.cards?.length
    ? tmpl.cards
    : tmpl
      ? [{ title: tmpl.body, image_url: tmpl.image_url, buttons: tmpl.buttons ?? [] }]
      : [];

  const tmplBySort = new Map((a.dm_templates ?? []).map((x) => [sortOf(x), x]));
  const extraRules = (a.triggers ?? [])
    .filter((x) => sortOf(x) >= 1)
    .sort((x, y) => sortOf(x) - sortOf(y))
    .map((trig) => {
      const tp = tmplBySort.get(sortOf(trig));
      return { keywords: trig.keywords ?? [], message: tp?.body ?? "", buttons: (tp?.buttons ?? []) as { label: string; url?: string; reply?: string }[] };
    });
  const defaults: AutomationDefaults = {
    id: a.id,
    name: a.name,
    ig_account_id: a.ig_account_id,
    media_scope: t?.media_scope,
    media_id: t?.media_id,
    media_ids: t?.media_ids?.length ? t.media_ids : t?.media_id ? [t.media_id] : [],
    keyword_mode: t?.keyword_mode,
    keywords: t?.keywords,
    negative_keywords: t?.negative_keywords ?? [],
    public_reply_text: tmpl?.public_reply_text,
    fallback_reply: tmpl?.fallback_reply,
    opening_message: tmpl?.opening_message,
    opening_button: tmpl?.opening_button,
    cards,
    extraRules,
  };

  return (
    <div>
      <h1 className="mb-5 text-2xl font-bold">Edit automation</h1>
      {error && <p className="mb-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      <AutomationForm action={updateAutomation} accounts={accounts ?? []} media={media} defaults={defaults} submitLabel="Save changes" />
    </div>
  );
}
