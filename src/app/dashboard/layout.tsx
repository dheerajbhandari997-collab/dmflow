import { requireOrg, isAdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { DashNav } from "./_nav";
import { ThemeToggle } from "./_theme-toggle";

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="brand-mark flex h-9 w-9 items-center justify-center rounded-xl text-white">
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
          <path d="M13 2 4 14h7l-1 8 10-12h-7z" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <div className="leading-tight">
        <div className="text-[15px] font-extrabold tracking-tight"><span className="brand">DMFlow</span></div>
        <div className="text-[10px] font-medium text-dim">Instagram automation</div>
      </div>
    </div>
  );
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const org = await requireOrg();
  const admin = await isAdminUser();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const email = user?.email ?? "";
  const initial = (email || org.name || "?").charAt(0).toUpperCase();

  return (
    <div className="min-h-screen md:flex">
      {/* desktop sidebar */}
      <aside className="glass sticky top-0 hidden h-screen w-[256px] flex-col border-r border-border p-4 md:flex">
        <div className="px-1 py-1.5"><BrandMark /></div>

        <div className="mt-5 px-2 text-[10px] font-semibold uppercase tracking-wider text-dim">Menu</div>
        <DashNav variant="sidebar" isAdmin={admin} />

        {/* theme toggle + user block */}
        <div className="mt-auto">
          <ThemeToggle />
        </div>
        <div className="border-t border-border pt-3">
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: "linear-gradient(135deg,#8b7cff,#e879f9)" }}>{initial}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">{org.name}</div>
              <div className="truncate text-[11px] text-dim">{email}</div>
            </div>
            <form action={signOut}>
              <button type="submit" aria-label="Sign out" className="flex h-8 w-8 items-center justify-center rounded-lg text-dim transition-colors hover:bg-surface-2 hover:text-danger">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* mobile top bar */}
      <header className="glass sticky top-0 z-30 flex items-center justify-between border-b border-border px-4 py-3 md:hidden">
        <BrandMark />
        <div className="flex items-center gap-1">
          <ThemeToggle compact />
          <form action={signOut}>
            <button type="submit" className="flex h-8 w-8 items-center justify-center rounded-lg text-dim hover:text-danger">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            </button>
          </form>
        </div>
      </header>

      <main className="flex-1 p-5 pb-24 md:p-8 md:pb-8">
        <div className="mx-auto max-w-5xl animate-in">{children}</div>
      </main>

      <DashNav variant="mobile" isAdmin={admin} />
    </div>
  );
}
