"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Gamepad2,
  Layers,
  Radio,
  RotateCcw,
  Users,
} from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, Skeleton } from "@/components/ui/StateViews";
import { adminService } from "@/services/admin.service";
import type { AdminSession, AdminStats, AdminUser } from "@/types/admin";

function mapStatus(status: AdminUser["status"]) {
  if (status === "ONLINE") return "online" as const;
  if (status === "AWAY") return "absent" as const;
  return "offline" as const;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentUsers, setRecentUsers] = useState<AdminUser[]>([]);
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [statsRes, usersRes, sessionsRes] = await Promise.all([
        adminService.getStats(),
        adminService.listUsers(),
        adminService.listSessions(),
      ]);
      setStats(statsRes);
      setRecentUsers(usersRes.slice(0, 5));
      setSessions(sessionsRes.filter((s) => s.status === "ACTIVE").slice(0, 4));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les statistiques admin."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [statsRes, usersRes, sessionsRes] = await Promise.all([
          adminService.getStats(),
          adminService.listUsers(),
          adminService.listSessions(),
        ]);
        if (active) {
          setStats(statsRes);
          setRecentUsers(usersRes.slice(0, 5));
          setSessions(
            sessionsRes.filter((s) => s.status === "ACTIVE").slice(0, 4)
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger les statistiques admin."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const kpis = stats
    ? [
        {
          label: "Utilisateurs",
          value: stats.totalUsers,
          sub: `${stats.onlineUsers} en ligne · ${stats.activeUsers} actifs`,
          href: "/admin/users",
          icon: Users,
          accent: "text-brand-yellow",
        },
        {
          label: "Jeux catalogue",
          value: stats.totalGames,
          sub: `${stats.activeGames} disponibles`,
          href: "/admin/games",
          icon: Gamepad2,
          accent: "text-status-online",
        },
        {
          label: "Plateformes",
          value: stats.totalPlatforms,
          sub: `${stats.activePlatforms} actives`,
          href: "/admin/platforms",
          icon: Layers,
          accent: "text-brand-yellow",
        },
        {
          label: "Sessions Live",
          value: stats.activeSessions,
          sub: `${stats.activeHonks} honks actifs`,
          href: "/admin/sessions",
          icon: Radio,
          accent: "text-status-online",
        },
      ]
    : [];

  return (
    <AdminShell>
      <TopAppBar
        title="Vue d'ensemble"
        subtitle="Pilotage Honks"
        rightAction={
          <Button
            variant="secondary"
            size="sm"
            onClick={loadData}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Actualiser
          </Button>
        }
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-8 animate-fade-in">
        {error && <ErrorBanner message={error} onRetry={loadData} />}

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-2xl" />
              ))
            : kpis.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <Link
                    key={kpi.label}
                    href={kpi.href}
                    className="rounded-2xl bg-card border border-subtle p-5 flex flex-col justify-between gap-3 hover:border-brand-yellow transition-all duration-200 shadow-card"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs uppercase tracking-wider text-text-muted">
                        {kpi.label}
                      </span>
                      <Icon className={`h-5 w-5 ${kpi.accent}`} />
                    </div>
                    <div>
                      <p className="font-display font-extrabold text-3xl text-text-primary">
                        {kpi.value}
                      </p>
                      <p className="font-mono text-xs text-text-secondary mt-1">
                        {kpi.sub}
                      </p>
                    </div>
                  </Link>
                );
              })}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-3xl bg-card border border-subtle p-5 space-y-4 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-extrabold text-lg text-text-primary">
                  Sessions en cours
                </h2>
                <span className="h-2.5 w-2.5 rounded-full bg-status-online animate-pulse-live" />
              </div>
              <Link
                href="/admin/sessions"
                className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-text-secondary hover:text-brand-yellow"
              >
                <span>Gérer</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 rounded-2xl" />
                <Skeleton className="h-16 rounded-2xl" />
              </div>
            ) : sessions.length === 0 ? (
              <div className="rounded-2xl bg-surface border border-dashed border-subtle p-6 text-center space-y-1">
                <Bell className="h-5 w-5 text-text-muted mx-auto" />
                <p className="text-sm text-text-secondary">
                  Aucune session active en ce moment.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl bg-surface border border-subtle p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-text-primary truncate">
                        {s.gameName}
                      </p>
                      <p className="font-mono text-xs text-text-muted truncate">
                        Hôte : @{s.creatorUsername} · {s.participants.length}{" "}
                        joueurs
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-status-online/15 text-status-online font-mono text-xs font-semibold shrink-0">
                      LIVE
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl bg-card border border-subtle p-5 space-y-4 shadow-card">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-lg text-text-primary">
                Derniers utilisateurs
              </h2>
              <Link
                href="/admin/users"
                className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-text-secondary hover:text-brand-yellow"
              >
                <span>Tout voir</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-14 rounded-2xl" />
                <Skeleton className="h-14 rounded-2xl" />
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentUsers.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-2xl bg-surface border border-subtle p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        initials={u.username.slice(0, 2).toUpperCase()}
                        src={u.avatarUrl ?? undefined}
                        status={mapStatus(u.status)}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm text-text-primary truncate">
                          {u.firstName} {u.lastName}
                        </p>
                        <p className="font-mono text-xs text-text-muted truncate">
                          @{u.username} · {u.email}
                        </p>
                      </div>
                    </div>
                    <span
                      className={
                        u.role === "ADMIN"
                          ? "px-2 py-0.5 rounded-md bg-brand-yellow text-canvas font-mono text-xs font-bold shrink-0"
                          : "px-2 py-0.5 rounded-md bg-elevated text-text-secondary font-mono text-xs shrink-0"
                      }
                    >
                      {u.role}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
