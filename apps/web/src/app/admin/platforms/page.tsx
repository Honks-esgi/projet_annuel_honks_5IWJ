"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { Edit3, Eye, EyeOff, Layers, Plus, Trash2, X } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StateViews";
import { useAdminData } from "@/hooks/useAdminData";
import { cn } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import type { AdminPlatform } from "@/types/admin";

export default function AdminPlatformsPage() {
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [confirmDeletePlatform, setConfirmDeletePlatform] =
    useState<AdminPlatform | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AdminPlatform | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [labelInput, setLabelInput] = useState("");
  const [sortOrderInput, setSortOrderInput] = useState("0");
  const [isSaving, setIsSaving] = useState(false);

  const fetchPlatforms = useCallback(
    () => adminService.listPlatforms(),
    [],
  );

  const {
    data,
    setData,
    isLoading,
    error,
    setError,
    refresh: refreshPlatforms,
  } = useAdminData(fetchPlatforms, "Failed to load platforms.");

  const platforms = useMemo(() => data ?? [], [data]);

  const setPlatforms = useCallback(
    (updater: (prev: AdminPlatform[]) => AdminPlatform[]) => {
      setData((prev) => updater(prev ?? []));
    },
    [setData],
  );

  const openCreate = () => {
    setEditing(null);
    setKeyInput("");
    setLabelInput("");
    setSortOrderInput(String(platforms.length + 1));
    setShowForm(true);
  };

  const openEdit = (p: AdminPlatform) => {
    setEditing(p);
    setKeyInput(p.key);
    setLabelInput(p.label);
    setSortOrderInput(String(p.sortOrder));
    setShowForm(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      if (editing) {
        const updated = await adminService.updatePlatform(editing.id, {
          key: keyInput.trim().toUpperCase(),
          label: labelInput.trim(),
          sortOrder: Number(sortOrderInput) || 0,
        });
        setPlatforms((prev) =>
          prev.map((p) => (p.id === editing.id ? { ...p, ...updated } : p))
        );
      } else {
        const created = await adminService.createPlatform({
          key: keyInput.trim().toUpperCase(),
          label: labelInput.trim(),
          sortOrder: Number(sortOrderInput) || 0,
          active: true,
        });
        setPlatforms((prev) => [...prev, created]);
      }
      setShowForm(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save platform."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (p: AdminPlatform) => {
    setMutatingId(p.id);
    try {
      const updated = await adminService.updatePlatform(p.id, {
        active: !p.active,
      });
      setPlatforms((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, ...updated } : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update platform.");
    } finally {
      setMutatingId(null);
    }
  };

  const handleDelete = async (p: AdminPlatform) => {
    setMutatingId(p.id);
    try {
      await adminService.deletePlatform(p.id);
      setPlatforms((prev) => prev.filter((item) => item.id !== p.id));
      setConfirmDeletePlatform(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete platform."
      );
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <AdminShell>
      <TopAppBar
        title="Game Platforms"
        subtitle="Manage available platforms"
        rightAction={
          <Button
            variant="primary"
            size="sm"
            onClick={openCreate}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add
          </Button>
        }
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
        {error && <ErrorBanner message={error} onRetry={refreshPlatforms} />}

        {showForm && (
          <form
            onSubmit={handleSave}
            className="rounded-2xl bg-card border border-brand-yellow/40 p-5 space-y-4 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs uppercase tracking-wider text-brand-yellow">
                {editing ? `Edit ${editing.label}` : "New platform"}
              </p>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-text-muted hover:text-text-primary cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Key (e.g. SWITCH)"
                required
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
              />
              <Input
                label="Display label (e.g. Switch)"
                required
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
              />
              <Input
                label="Sort order"
                type="number"
                value={sortOrderInput}
                onChange={(e) => setSortOrderInput(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={isSaving}>
                Save
              </Button>
            </div>
          </form>
        )}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
        ) : platforms.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No platforms configured"
            description="Add platforms available for game filtering on mobile & web."
          />
        ) : (
          <div className="space-y-3">
            {platforms.map((p) => {
              const busy = mutatingId === p.id;
              return (
                <article
                  key={p.id}
                  className={cn(
                    "rounded-2xl bg-card border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card",
                    p.active ? "border-subtle" : "border-status-danger/35 opacity-75"
                  )}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="h-10 w-10 rounded-xl bg-elevated border border-subtle flex items-center justify-center font-mono text-sm font-bold text-brand-yellow shrink-0">
                      #{p.sortOrder}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-display font-bold text-base text-text-primary">
                          {p.label}
                        </p>
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-subtle font-mono text-xs text-text-secondary">
                          {p.key}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md font-mono text-xs font-semibold",
                            p.active
                              ? "bg-status-online/15 text-status-online"
                              : "bg-status-danger/15 text-status-danger"
                          )}
                        >
                          {p.active ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant={p.active ? "warning" : "success"}
                      size="sm"
                      disabled={busy}
                      onClick={() => handleToggleActive(p)}
                      leftIcon={
                        p.active ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )
                      }
                    >
                      {p.active ? "Disable" : "Enable"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => openEdit(p)}
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => setConfirmDeletePlatform(p)}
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
        open={Boolean(confirmDeletePlatform)}
        title="Delete this platform?"
        description={
          confirmDeletePlatform
            ? `Platform "${confirmDeletePlatform.label}" will be permanently deleted.`
            : ""
        }
        confirmLabel="Delete"
        isLoading={
          Boolean(confirmDeletePlatform) &&
          mutatingId === confirmDeletePlatform?.id
        }
        onCancel={() => setConfirmDeletePlatform(null)}
        onConfirm={() => {
          if (confirmDeletePlatform) void handleDelete(confirmDeletePlatform);
        }}
      />
    </AdminShell>
  );
}
