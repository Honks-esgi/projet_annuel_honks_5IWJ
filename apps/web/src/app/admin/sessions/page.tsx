"use client";

import { useCallback, useMemo, useState } from "react";
import { Ban, Bell, Radio, Users } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SegmentedTabs, type TabOption } from "@/components/ui/SegmentedTabs";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StateViews";
import { useAdminData } from "@/hooks/useAdminData";
import { cn } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import type { AdminHonk, AdminSession } from "@/types/admin";

type SupervisionTab = "sessions" | "honks";

interface SupervisionData {
  sessions: AdminSession[];
  honks: AdminHonk[];
}

export default function AdminSessionsPage() {
  const [tab, setTab] = useState<SupervisionTab>("sessions");
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { type: "session"; item: AdminSession }
    | { type: "honk"; item: AdminHonk }
    | null
  >(null);

  const fetchSupervision = useCallback(async (): Promise<SupervisionData> => {
    const [sessionsList, honksList] = await Promise.all([
      adminService.listSessions(),
      adminService.listHonks(),
    ]);
    return { sessions: sessionsList, honks: honksList };
  }, []);

  const {
    data,
    setData,
    isLoading,
    error,
    setError,
    refresh: refreshData,
  } = useAdminData(fetchSupervision, "Failed to load sessions and honks.");

  const sessions = useMemo(() => data?.sessions ?? [], [data]);
  const honks = useMemo(() => data?.honks ?? [], [data]);

  const setSessions = useCallback(
    (updater: (prev: AdminSession[]) => AdminSession[]) => {
      setData((prev) =>
        prev ? { ...prev, sessions: updater(prev.sessions) } : prev,
      );
    },
    [setData],
  );

  const setHonks = useCallback(
    (updater: (prev: AdminHonk[]) => AdminHonk[]) => {
      setData((prev) => (prev ? { ...prev, honks: updater(prev.honks) } : prev));
    },
    [setData],
  );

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
      setConfirmAction(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to disband this session."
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
      setConfirmAction(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to cancel this Honk."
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
        title="Live Supervision"
        subtitle="Sessions & Honks moderation"
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
        <SegmentedTabs options={tabs} value={tab} onChange={setTab} />

        {error && <ErrorBanner message={error} onRetry={refreshData} />}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : tab === "sessions" ? (
          sessions.length === 0 ? (
            <EmptyState
              icon={<Radio className="h-5 w-5" />}
              title="No sessions recorded"
              description="Sessions created by players will appear here."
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
                      Host: @{s.creatorUsername}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        {s.participants.map((p) => `@${p.username}`).join(", ") ||
                          "No active participants"}
                      </span>
                    </div>
                  </div>

                  {s.status === "ACTIVE" && (
                    <Button
                      variant="danger"
                      size="sm"
                      isLoading={mutatingId === s.id}
                      onClick={() => setConfirmAction({ type: "session", item: s })}
                      leftIcon={<Ban className="h-3.5 w-3.5" />}
                    >
                      Disband
                    </Button>
                  )}
                </article>
              ))}
            </div>
          )
        ) : honks.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="No Honks recorded"
            description="Honks sent by users will appear here."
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
                    From @{h.creatorUsername} →{" "}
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
                    onClick={() => setConfirmAction({ type: "honk", item: h })}
                    leftIcon={<Ban className="h-3.5 w-3.5" />}
                  >
                    Cancel
                  </Button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === "session"
            ? "Disband this session?"
            : "Cancel this Honk?"
        }
        description={
          confirmAction?.type === "session"
            ? `Session "${confirmAction.item.gameName}" hosted by @${confirmAction.item.creatorUsername} will be closed for all players.`
            : confirmAction?.type === "honk"
              ? `Honk "${confirmAction.item.gameName}" by @${confirmAction.item.creatorUsername} will be cancelled and its attached session will be closed.`
              : ""
        }
        confirmLabel={
          confirmAction?.type === "session" ? "Disband" : "Cancel Honk"
        }
        isLoading={
          Boolean(confirmAction) && mutatingId === confirmAction?.item.id
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.type === "session") {
            void handleDisband(confirmAction.item.id);
          } else {
            void handleCancelHonk(confirmAction.item.id);
          }
        }}
      />
    </AdminShell>
  );
}
