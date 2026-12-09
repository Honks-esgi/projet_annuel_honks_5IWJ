"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Gamepad2,
  LayoutDashboard,
  Layers,
  LogOut,
  Radio,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { adminService } from "@/services/admin.service";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { label: "OVERVIEW", href: "/admin", icon: LayoutDashboard },
  { label: "USERS", href: "/admin/users", icon: Users },
  { label: "GAMES", href: "/admin/games", icon: Gamepad2 },
  { label: "PLATFORMS", href: "/admin/platforms", icon: Layers },
  { label: "SESSIONS", href: "/admin/sessions", icon: Radio },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const isRouteActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  const handleLogout = async () => {
    await adminService.logout();
    router.push("/admin/login");
  };

  return (
    <div className="min-h-dvh bg-canvas text-text-primary flex flex-col md:flex-row">
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 md:left-0 bg-surface border-r border-subtle z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-subtle">
          <Link href="/admin" className="flex items-center gap-2.5 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/honk-logo.svg"
              alt="Logo HONKS"
              className="h-9 w-9 rounded-xl object-contain transition-all duration-200 group-hover:scale-105"
            />
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-xl tracking-tight text-text-primary">
                HONKS
              </span>
              <span className="px-2 py-0.5 rounded-md bg-brand-yellow text-canvas font-mono text-xs font-bold uppercase">
                ADMIN
              </span>
            </div>
          </Link>
        </div>

        <nav
          aria-label="Navigation administration"
          className="flex-1 px-3 py-5 flex flex-col gap-1.5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-3 rounded-xl font-mono text-xs uppercase tracking-wider transition-all duration-200",
                  active
                    ? "bg-elevated text-brand-yellow border border-subtle shadow-card"
                    : "text-text-secondary hover:text-text-primary hover:bg-card"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4",
                    active ? "text-brand-yellow" : "text-text-muted"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-subtle space-y-3">
          <div className="flex items-center gap-2 px-2 text-xs text-text-muted font-mono">
            <ShieldCheck className="h-4 w-4 text-status-online shrink-0" />
            <span className="truncate">Back-office sécurisé</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-10 rounded-xl bg-status-danger/10 text-status-danger border border-status-danger/30 font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-status-danger/20 active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto w-full">{children}</div>
      </main>

      <nav
        aria-label="Navigation mobile admin"
        className="md:hidden fixed bottom-0 inset-x-0 h-18 bg-canvas/95 backdrop-blur-md border-t border-subtle z-40 px-1 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-1.5 px-2 rounded-xl transition-all duration-200",
                active
                  ? "text-brand-yellow"
                  : "text-text-muted hover:text-text-secondary"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="font-mono text-xs tracking-wider">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
