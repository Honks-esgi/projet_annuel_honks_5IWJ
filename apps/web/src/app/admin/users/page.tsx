"use client";

import { useCallback, useMemo, useState } from "react";
import { Shield, ShieldOff, Trash2, UserCheck, UserX, Users } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SearchBar } from "@/components/ui/SearchBar";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StateViews";
import { useAdminData } from "@/hooks/useAdminData";
import { cn, mapUserStatus, toSafeHttpUrl } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import type { AdminUser } from "@/types/admin";

type UserFilter = "ALL" | "ADMIN" | "USER" | "INACTIVE";

interface UsersData {
  users: AdminUser[];
  currentAdminId: string;
}

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<UserFilter>("ALL");
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<AdminUser | null>(null);

  const fetchUsers = useCallback(async (): Promise<UsersData> => {
    const [list, me] = await Promise.all([
      adminService.listUsers(),
      adminService.getMe(),
    ]);
    return { users: list, currentAdminId: me.id };
  }, []);

  const {
    data,
    setData,
    isLoading,
    error,
    setError,
    refresh: refreshUsers,
  } = useAdminData(fetchUsers, "Failed to load users.");

  const users = useMemo(() => data?.users ?? [], [data]);
  const currentAdminId = data?.currentAdminId ?? null;

  const setUsers = useCallback(
    (updater: (prev: AdminUser[]) => AdminUser[]) => {
      setData((prev) => (prev ? { ...prev, users: updater(prev.users) } : prev));
    },
    [setData],
  );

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
        (u.username ?? "").toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        `${u.firstName ?? ""} ${u.lastName ?? ""}`.toLowerCase().includes(q);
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
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, ...updated } : u))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update user."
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
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, ...updated } : u))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update user role."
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
      setConfirmDeleteUser(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete user."
      );
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <AdminShell>
      <TopAppBar
        title="Users"
        subtitle={`${users.length} registered accounts`}
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
        <div className="space-y-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by username, name, or email..."
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { key: "ALL", label: "All" },
                { key: "ADMIN", label: "Admins" },
                { key: "USER", label: "Players" },
                { key: "INACTIVE", label: "Disabled" },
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

        {error && <ErrorBanner message={error} onRetry={refreshUsers} />}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No users found"
            description="Adjust your filters or search query to see other accounts."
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
                      initials={(u.username ?? "").slice(0, 2).toUpperCase() || "?"}
                      src={toSafeHttpUrl(u.avatarUrl) ?? undefined}
                      status={mapUserStatus(u.status)}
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
                            DISABLED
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
                      {u.isActive ? "Disable" : "Enable"}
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
                      {u.role === "ADMIN" ? "Set Player" : "Set Admin"}
                    </Button>

                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy || isSelf}
                      onClick={() => setConfirmDeleteUser(u)}
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    >
                      Delete
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteUser)}
        title="Delete this account?"
        description={
          confirmDeleteUser
            ? `Account @${confirmDeleteUser.username} will be permanently deleted.`
            : ""
        }
        confirmLabel="Delete"
        isLoading={
          Boolean(confirmDeleteUser) && mutatingId === confirmDeleteUser?.id
        }
        onCancel={() => setConfirmDeleteUser(null)}
        onConfirm={() => {
          if (confirmDeleteUser) void handleDelete(confirmDeleteUser);
        }}
      />
    </AdminShell>
  );
}
