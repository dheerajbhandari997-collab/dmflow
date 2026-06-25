"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/dashboard", label: "Overview", icon: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" },
  { href: "/dashboard/automations", label: "Automations", icon: "M13 2 3 14h7l-1 8 11-12h-7z" },
  { href: "/dashboard/automations/templates", label: "Templates", icon: "M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v3H4zM4 11h7v9H5a1 1 0 0 1-1-1zm10 0h6v8a1 1 0 0 1-1 1h-5z" },
  { href: "/dashboard/accounts", label: "Instagram", icon: "" }, // camera handled below
  { href: "/dashboard/contacts", label: "Contacts", icon: "M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8" },
  { href: "/dashboard/analytics", label: "Insights", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/dashboard/settings", label: "Settings", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.5-2.3 1a7 7 0 0 0-1.7-1l-.4-2.5h-4l-.4 2.5a7 7 0 0 0-1.7 1l-2.3-1-2 3.5 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.5 2.3-1a7 7 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7 7 0 0 0 1.7-1l2.3 1 2-3.5-2-1.5a7 7 0 0 0 .1-1z" },
];

function Icon({ href, d }: { href: string; d: string }) {
  if (href === "/dashboard/accounts") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden>
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" className="h-5 w-5" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const adminItem = { href: "/dashboard/admin", label: "Admin", icon: "M12 2 4 5v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V5z" };

// Mobile bottom bar shows the most-used destinations (others live in the sidebar).
const MOBILE_HREFS = ["/dashboard", "/dashboard/automations", "/dashboard/accounts", "/dashboard/contacts", "/dashboard/settings"];

export function DashNav({ variant, isAdmin = false }: { variant: "sidebar" | "mobile"; isAdmin?: boolean }) {
  const path = usePathname();
  const navItems = isAdmin ? [...items, adminItem] : items;
  // Active = the nav item whose href is the longest matching prefix of the path,
  // so /automations/templates highlights Templates, not Automations.
  const activeHref = navItems
    .filter((n) => (n.href === "/dashboard" ? path === n.href : path === n.href || path.startsWith(n.href + "/")))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const isActive = (href: string) => href === activeHref;

  if (variant === "mobile") {
    const mobileItems = MOBILE_HREFS.map((h) => navItems.find((n) => n.href === h)).filter(Boolean) as typeof navItems;
    return (
      <nav className="glass fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 md:hidden">
        {mobileItems.map((n) => (
          <Link key={n.href} href={n.href}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium ${isActive(n.href) ? "text-accent" : "text-dim"}`}>
            <Icon href={n.href} d={n.icon} />
            <span className="max-w-full truncate">{n.label === "Automations" ? "Autos" : n.label === "Instagram" ? "IG" : n.label}</span>
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav className="mt-1.5 flex flex-1 flex-col gap-1">
      {navItems.map((n) => (
        <Link key={n.href} href={n.href}
          className={`nav-item flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${isActive(n.href) ? "nav-item-active" : "font-medium text-dim hover:bg-surface-2 hover:text-text"}`}>
          <Icon href={n.href} d={n.icon} />
          {n.label}
        </Link>
      ))}
    </nav>
  );
}
