import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";

const nav = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/automations", label: "Automations" },
  { href: "/dashboard/contacts", label: "Contacts" },
  { href: "/dashboard/accounts", label: "Instagram" },
  { href: "/dashboard/settings", label: "Settings" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const org = await requireOrg();
  return (
    <div className="flex min-h-screen bg-neutral-50">
      <aside className="flex w-60 flex-col border-r border-neutral-200 bg-white p-4">
        <div className="px-2 py-3">
          <div className="text-lg font-bold text-indigo-600">DMFlow</div>
          <div className="mt-0.5 truncate text-xs text-neutral-500">{org.name}</div>
        </div>
        <nav className="mt-4 flex flex-1 flex-col gap-1">
          {nav.map((n) => (
            <Link key={n.href} href={n.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100">
              {n.label}
            </Link>
          ))}
        </nav>
        <form action={signOut}>
          <button type="submit"
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-neutral-500 hover:bg-neutral-100">
            Sign out
          </button>
        </form>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
