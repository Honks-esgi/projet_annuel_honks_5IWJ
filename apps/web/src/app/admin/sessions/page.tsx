"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, Bell, Radio, Users } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { Button } from "@/components/ui/Button";
import { SegmentedTabs, type TabOption } from "@/components/ui/SegmentedTabs";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StateViews";
import { cn } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import type { AdminHonk, AdminSession } from "@/types/admin";

type SupervisionTab = "sessions" | "honks";

export default function AdminSessionsPage() {
  const [tab, setTab] = useState<SupervisionTab>("sessions");
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [honks, setHonks] = useState<AdminHonk[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [sessionsList, honksList] = await Promise.all([
        adminService.listSessions(),
        adminService.listHonks(),
      ]);
      setSessions(sessionsList);
      setHonks(honksList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les sessions et honks."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [sessionsList, honksList] = await Promise.all([
          adminService.listSessions(),
          adminService.listHonks(),
        ]);
        if (active) {
          setSessions(sessionsList);
          setHonks(honksList);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger les sessions et honks."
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

  const handleDisband = async (sessionId: string) => {
    setMutatingId(sessionId);
    try {
      await adminService.disbandSession(sessionId);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, status: "ENDED", endedAt: new Date().toISOString() }
            : s
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de dissoudre cette session."
      );
    } finally {
      setMutatingId(null);
    }
  };

  const handleCancelHonk = async (honkId: string) => {
    setMutatingId(honkId);
    try {
      await adminService.cancelHonk(honkId);
      setHonks((prev) =>
        prev.map((h) => (h.id === honkId ? { ...h, status: "CANCELLED" } : h))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible d'annuler ce Honk."
      );
    } finally {
      setMutatingId(null);
    }
  };

  const tabs: TabOption<SupervisionTab>[] = [
    {
      value: "sessions",
      label: "Sessions",
      count: sessions.filter((s) => s.status === "ACTIVE").length,
    },
    {
      value: "honks",
      label: "Honks",
      count: honks.filter((h) => h.status === "ACTIVE").length,
    },
  ];

  return (
    <AdminShell>
      <TopAppBar
        title="Supervision Temps Réel"
        subtitle="Modération des sessions & honks"
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
        <SegmentedTabs options={tabs} value={tab} onChange={setTab} />

        {error && <ErrorBanner message={error} onRetry={loadData} />}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : tab === "sessions" ? (
          sessions.length === 0 ? (
            <EmptyState
              icon={<Radio className="h-5 w-5" />}
              title="Aucune session enregistrée"
              description="Les sessions créées par les joueurs apparaîtront ici."
            />
          ) : (
            <div className="space-y-3">
              {sessions.map((s) => (
                <article
                  key={s.id}
                  className="rounded-2xl bg-card border border-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-bold text-base text-text-primary">
                        {s.gameName}
                      </h3>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full font-mono text-xs font-semibold",
                          s.status === "ACTIVE"
                            ? "bg-status-online/15 text-status-online"
                            : "bg-elevated text-text-muted"
                        )}
                      >
                        {s.status}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-text-secondary">
                      Hôte : @{s.creatorUsername}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        {s.participants.map((p) => `@${p.username}`).join(", ") ||
                          "Aucun participant actif"}
                      </span>
                    </div>
                  </div>

                  {s.status === "ACTIVE" && (
                    <Button
                      variant="danger"
                      size="sm"
                      isLoading={mutatingId === s.id}
                      onClick={() => handleDisband(s.id)}
                      leftIcon={<Ban className="h-3.5 w-3.5" />}
                    >
                      Dissoudre
                    </Button>
                  )}
                </article>
              ))}
            </div>
          )
        ) : honks.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="Aucun Honk enregistré"
            description="Les signaux envoyés par les utilisateurs apparaîtront ici."
          />
        ) : (
          <div className="space-y-3">
            {honks.map((h) => (
              <article
                key={h.id}
                className="rounded-2xl bg-card border border-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-base text-text-primary">
                      {h.gameName}
                    </h3>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full font-mono text-xs font-semibold",
                        h.status === "ACTIVE"
                          ? "bg-brand-yellow/15 text-brand-yellow"
                          : h.status === "CANCELLED"
                            ? "bg-status-danger/15 text-status-danger"
                            : "bg-elevated text-text-muted"
                      )}
                    >
                      {h.status}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-text-secondary">
                    De @{h.creatorUsername} →{" "}
                    {h.recipients.map((r) => `@${r.username}`).join(", ")}
                  </p>
                  {h.message && (
                    <p className="text-sm text-text-secondary">
                      “{h.message}”
                    </p>
                  )}
                </div>

                {h.status === "ACTIVE" && (
                  <Button
                    variant="danger"
                    size="sm"
                    isLoading={mutatingId === h.id}
                    onClick={() => handleCancelHonk(h.id)}
                    leftIcon={<Ban className="h-3.5 w-3.5" />}
                  >
                    Annuler
                  </Button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
