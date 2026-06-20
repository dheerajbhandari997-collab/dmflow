import { requireOrg, isAdminUser } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";
import { DashNav } from "./_nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const org = await requireOrg();
  const admin = await isAdminUser();
  return (
    <div className="min-h-screen md:flex">
      {/* desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 flex-col border-r border-border bg-surface/60 p-4 backdrop-blur md:flex">
        <div className="px-2 py-2">
          <div className="text-lg font-bold tracking-tight"><span className="brand">DMFlow</span></div>
          <div className="mt-0.5 truncate text-xs text-dim">{org.name}</div>
        </div>
        <DashNav variant="sidebar" isAdmin={admin} />
        <form action={signOut}>
          <button type="submit" className="w-full rounded-lg px-3 py-2 text-left text-sm text-dim transition-colors hover:bg-surface-2 hover:text-text">
            Sign out
          </button>
        </form>
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface/80 px-4 py-3 backdrop-blur md:hidden">
        <div className="text-base font-bold tracking-tight"><span className="brand">DMFlow</span></div>
        <form action={signOut}>
          <button type="submit" className="text-xs text-dim hover:text-text">Sign out</button>
        </form>
      </header>

      <main className="flex-1 p-5 pb-24 md:p-8 md:pb-8">
        <div className="mx-auto max-w-5xl animate-in">{children}</div>
      </main>

      <DashNav variant="mobile" isAdmin={admin} />
    </div>
  );
}
