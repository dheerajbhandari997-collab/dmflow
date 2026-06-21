"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/dashboard", label: "Overview", icon: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" },
  { href: "/dashboard/automations", label: "Automations", icon: "M13 2 3 14h7l-1 8 11-12h-7z" },
  { href: "/dashboard/ai", label: "AI Assistant", icon: "M12 2a2 2 0 0 1 2 2v1h3a2 2 0 0 1 2 2v3h1a2 2 0 0 1 0 4h-1v3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-3H4a2 2 0 0 1 0-4h1V7a2 2 0 0 1 2-2h3V4a2 2 0 0 1 2-2zM9 11h.01M15 11h.01M9.5 15h5" },
  { href: "/dashboard/studio", label: "Content Studio", icon: "M12 3v2m0 14v2M5 12H3m18 0h-2M7.8 7.8 6.3 6.3m11.4 0-1.5 1.5M7.8 16.2l-1.5 1.5m11.4 0-1.5-1.5M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" },
  { href: "/dashboard/products", label: "Products", icon: "M20 7 12 3 4 7m16 0-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" },
  { href: "/dashboard/accounts", label: "Instagram", icon: "" }, // camera handled below
  { href: "/dashboard/contacts", label: "Contacts", icon: "M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8" },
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

// Mobile bottom bar shows the 5 most-used destinations (others live in the sidebar).
const MOBILE_HREFS = ["/dashboard", "/dashboard/studio", "/dashboard/products", "/dashboard/ai", "/dashboard/automations"];

export function DashNav({ variant, isAdmin = false }: { variant: "sidebar" | "mobile"; isAdmin?: boolean }) {
  const path = usePathname();
  const navItems = isAdmin ? [...items, adminItem] : items;
  const isActive = (href: string) => (href === "/dashboard" ? path === href : path.startsWith(href));

  if (variant === "mobile") {
    const mobileItems = MOBILE_HREFS.map((h) => navItems.find((n) => n.href === h)).filter(Boolean) as typeof navItems;
    return (
      <nav className="glass fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 md:hidden">
        {mobileItems.map((n) => (
          <Link key={n.href} href={n.href}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium ${isActive(n.href) ? "text-accent" : "text-dim"}`}>
            <Icon href={n.href} d={n.icon} />
            <span className="max-w-full truncate">{n.label === "Automations" ? "Autos" : n.label === "Instagram" ? "IG" : n.label === "AI Assistant" ? "AI" : n.label === "Content Studio" ? "Studio" : n.label}</span>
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
