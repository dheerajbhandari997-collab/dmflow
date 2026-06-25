import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { AUTOMATION_TEMPLATES, TEMPLATE_CATEGORIES, type AutomationTemplate } from "@/lib/automationTemplates";

export const metadata = { title: "Templates · DMFlow" };

const CAT_STYLE: Record<string, string> = {
  "Sell & earn": "bg-emerald-500/12 text-emerald-600",
  "Capture leads": "bg-sky-500/12 text-sky-600",
  "Book clients": "bg-violet-500/12 text-violet-600",
  "Engage audience": "bg-amber-500/15 text-amber-600",
};

function TemplateCard({ t }: { t: AutomationTemplate }) {
  return (
    <Link href={`/dashboard/automations/new?template=${t.id}`} className="card-hover card flex items-start gap-3 p-4 text-left">
      <span className={`flex h-11 w-11 flex-none items-center justify-center rounded-xl text-xl ${CAT_STYLE[t.category] ?? "bg-accent/10 text-accent"}`}>{t.emoji}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="font-semibold leading-tight">{t.title}</h3>
          {t.featured && <span className="pill flex-none bg-amber-400/15 text-amber-600">⭐ Popular</span>}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-medium text-dim">💬 {t.keyword ? `“${t.keyword}”` : "any comment"}</span>
          <span className="text-accent">→</span>
          <span className="rounded-md bg-accent/10 px-1.5 py-0.5 font-medium text-accent">DM{t.buttonLabel ? ` + ${t.buttonLabel}` : ""}</span>
        </div>
      </div>
      <span className="flex-none self-center text-lg text-dim">›</span>
    </Link>
  );
}

export default async function TemplatesPage() {
  await requireOrg();

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-[28px]">Templates</h1>
          <p className="mt-0.5 text-sm text-dim">Pick one, drop in your link, go live in seconds.</p>
        </div>
        <Link href="/dashboard/automations/new" className="btn btn-ghost flex-none">Start from scratch</Link>
      </div>

      {TEMPLATE_CATEGORIES.map((cat) => {
        const items = AUTOMATION_TEMPLATES.filter((t) => t.category === cat);
        if (!items.length) return null;
        return (
          <section key={cat}>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-dim">{cat}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {items.map((t) => <TemplateCard key={t.id} t={t} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}
