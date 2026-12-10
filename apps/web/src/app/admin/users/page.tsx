"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Shield, ShieldOff, Trash2, UserCheck, UserX, Users } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { SearchBar } from "@/components/ui/SearchBar";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StateViews";
import { cn } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import type { AdminUser } from "@/types/admin";

type UserFilter = "ALL" | "ADMIN" | "USER" | "INACTIVE";

function mapStatus(status: AdminUser["status"]) {
  if (status === "ONLINE") return "online" as const;
  if (status === "AWAY") return "absent" as const;
  return "offline" as const;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [currentAdminId, setCurrentAdminId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<UserFilter>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [list, me] = await Promise.all([
        adminService.listUsers(),
        adminService.getMe(),
      ]);
      setUsers(list);
      setCurrentAdminId(me.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les utilisateurs."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [list, me] = await Promise.all([
          adminService.listUsers(),
          adminService.getMe(),
        ]);
        if (active) {
          setUsers(list);
          setCurrentAdminId(me.id);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger les utilisateurs."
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

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesFilter =
        filter === "ALL" ||
        (filter === "ADMIN" && u.role === "ADMIN") ||
        (filter === "USER" && u.role === "USER") ||
        (filter === "INACTIVE" && !u.isActive);
      const matchesSearch =
        !q ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [users, search, filter]);

  const handleToggleActive = async (user: AdminUser) => {
    setMutatingId(user.id);
    setError(null);
    try {
      const updated = await adminService.updateUser(user.id, {
        isActive: !user.isActive,
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la mise à jour."
      );
    } finally {
      setMutatingId(null);
    }
  };

  const handleToggleRole = async (user: AdminUser) => {
    setMutatingId(user.id);
    setError(null);
    try {
      const nextRole = user.role === "ADMIN" ? "USER" : "ADMIN";
      const updated = await adminService.updateUser(user.id, {
        role: nextRole,
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors du changement de rôle."
      );
    } finally {
      setMutatingId(null);
    }
  };

  const handleDelete = async (user: AdminUser) => {
    setMutatingId(user.id);
    setError(null);
    try {
      await adminService.deleteUser(user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de supprimer ce compte."
      );
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <AdminShell>
      <TopAppBar
        title="Utilisateurs"
        subtitle={`${users.length} comptes enregistrés`}
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
        <div className="space-y-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Rechercher par pseudo, nom ou email..."
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { key: "ALL", label: "Tous" },
                { key: "ADMIN", label: "Admins" },
                { key: "USER", label: "Joueurs" },
                { key: "INACTIVE", label: "Désactivés" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setFilter(pill.key)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider border transition-all duration-200 shrink-0 cursor-pointer",
                  filter === pill.key
                    ? "bg-brand-yellow text-canvas border-brand-yellow font-semibold"
                    : "bg-surface text-text-secondary border-subtle hover:border-text-muted"
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorBanner message={error} onRetry={loadUsers} />}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="Aucun utilisateur trouvé"
            description="Modifie tes filtres ou ta recherche pour afficher d'autres comptes."
          />
        ) : (
          <div className="space-y-3">
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentAdminId;
              const busy = mutatingId === u.id;
              return (
                <article
                  key={u.id}
                  className={cn(
                    "rounded-2xl bg-card border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-card transition-all duration-200",
                    u.isActive ? "border-subtle" : "border-status-danger/35 opacity-80"
                  )}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Avatar
                      initials={u.username.slice(0, 2).toUpperCase()}
                      src={u.avatarUrl ?? undefined}
                      status={mapStatus(u.status)}
                      size="md"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display font-bold text-base text-text-primary truncate">
                          {u.firstName} {u.lastName}
                        </p>
                        <span className="font-mono text-xs text-text-muted">
                          @{u.username}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md font-mono text-xs font-semibold",
                            u.role === "ADMIN"
                              ? "bg-brand-yellow text-canvas"
                              : "bg-elevated text-text-secondary"
                          )}
                        >
                          {u.role}
                        </span>
                        {!u.isActive && (
                          <span className="px-2 py-0.5 rounded-md bg-status-danger/15 text-status-danger font-mono text-xs font-semibold">
                            DÉSACTIVÉ
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-secondary truncate">
                        {u.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant={u.isActive ? "warning" : "success"}
                      size="sm"
                      disabled={busy || isSelf}
                      onClick={() => handleToggleActive(u)}
                      leftIcon={
                        u.isActive ? (
                          <UserX className="h-3.5 w-3.5" />
                        ) : (
                          <UserCheck className="h-3.5 w-3.5" />
                        )
                      }
                    >
                      {u.isActive ? "Désactiver" : "Activer"}
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy || isSelf}
                      onClick={() => handleToggleRole(u)}
                      leftIcon={
                        u.role === "ADMIN" ? (
                          <ShieldOff className="h-3.5 w-3.5" />
                        ) : (
                          <Shield className="h-3.5 w-3.5" />
                        )
                      }
                    >
                      {u.role === "ADMIN" ? "Passer USER" : "Passer ADMIN"}
                    </Button>

                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy || isSelf}
                      onClick={() => handleDelete(u)}
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    >
                      Supprimer
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
