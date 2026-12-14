"use client";

import {
  useCallback,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  Edit3,
  Eye,
  EyeOff,
  Gamepad2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { SearchBar } from "@/components/ui/SearchBar";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StateViews";
import { useAdminData } from "@/hooks/useAdminData";
import { cn, toSafeHttpUrl } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import type {
  AdminGame,
  AdminPlatform,
  GameLookupSuggestion,
} from "@/types/admin";

interface GameFormState {
  igdbId: string;
  name: string;
  slug: string;
  coverUrl: string;
  genres: string;
  platforms: string[];
  onlineMax: string;
  offlineMax: string;
  active: boolean;
}

const EMPTY_FORM: GameFormState = {
  igdbId: "",
  name: "",
  slug: "",
  coverUrl: "",
  genres: "FPS,Action",
  platforms: ["PC"],
  onlineMax: "5",
  offlineMax: "0",
  active: true,
};

interface GamesData {
  games: AdminGame[];
  platforms: AdminPlatform[];
}

export default function AdminGamesPage() {
  const [search, setSearch] = useState("");
  const [selectedPlatform, setSelectedPlatform] = useState("ALL");
  const [mutatingId, setMutatingId] = useState<number | null>(null);
  const [confirmDeleteGame, setConfirmDeleteGame] = useState<AdminGame | null>(
    null,
  );
  const [editingGame, setEditingGame] = useState<AdminGame | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<GameFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [lookupQuery, setLookupQuery] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<GameLookupSuggestion[]>([]);

  const fetchGamesData = useCallback(async (): Promise<GamesData> => {
    const [gamesList, platformsList] = await Promise.all([
      adminService.listGames(),
      adminService.listPlatforms(),
    ]);
    return { games: gamesList, platforms: platformsList };
  }, []);

  const {
    data,
    setData,
    isLoading,
    error,
    setError,
    refresh: refreshData,
  } = useAdminData(fetchGamesData, "Failed to load games.");

  const games = useMemo(() => data?.games ?? [], [data]);
  const platforms = useMemo(() => data?.platforms ?? [], [data]);

  const setGames = useCallback(
    (updater: (prev: AdminGame[]) => AdminGame[]) => {
      setData((prev) => (prev ? { ...prev, games: updater(prev.games) } : prev));
    },
    [setData],
  );

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return games.filter((g) => {
      const matchesPlatform =
        selectedPlatform === "ALL" ||
        g.platforms.some((p) =>
          p.toUpperCase().includes(selectedPlatform.toUpperCase()),
        );
      const matchesQuery =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.genres.some((genre) => genre.toLowerCase().includes(q));
      return matchesPlatform && matchesQuery;
    });
  }, [games, search, selectedPlatform]);

  const openCreateModal = () => {
    setEditingGame(null);
    setForm(EMPTY_FORM);
    setLookupQuery("");
    setLookupError(null);
    setSuggestions([]);
    setShowModal(true);
  };

  const openEditModal = (game: AdminGame) => {
    setEditingGame(game);
    setForm({
      igdbId: String(game.igdbId),
      name: game.name,
      slug: game.slug,
      coverUrl: game.coverUrl ?? "",
      genres: game.genres.join(", "),
      platforms: game.platforms,
      onlineMax: String(game.onlineMax),
      offlineMax: String(game.offlineMax),
      active: game.active,
    });
    setLookupQuery(game.name);
    setLookupError(null);
    setSuggestions([]);
    setShowModal(true);
  };

  const applySuggestion = (s: GameLookupSuggestion) => {
    const availableLabels = new Set(
      platforms.map((p) => p.label.toUpperCase()),
    );
    const matchedPlatforms = s.platforms
      .map((sp) => {
        const match = platforms.find(
          (p) =>
            p.label.toUpperCase() === sp.toUpperCase() ||
            p.key.toUpperCase() === sp.toUpperCase(),
        );
        return match ? match.label : availableLabels.size === 0 ? sp : null;
      })
      .filter((p): p is string => Boolean(p));

    setForm((prev) => ({
      ...prev,
      igdbId: editingGame ? prev.igdbId : String(s.igdbId),
      name: s.name,
      slug: s.slug,
      coverUrl: s.coverUrl ?? prev.coverUrl,
      genres: s.genres.join(", "),
      platforms:
        matchedPlatforms.length > 0 ? matchedPlatforms : prev.platforms,
      onlineMax: String(s.onlineMax),
      offlineMax: String(s.offlineMax),
    }));
    setSuggestions([]);
    setLookupError(null);
  };

  const handleAutoFill = async () => {
    const query = (lookupQuery || form.name).trim();
    if (query.length < 2) {
      setLookupError("Enter at least 2 characters to search for a game.");
      return;
    }
    setIsLookingUp(true);
    setLookupError(null);
    try {
      const results = await adminService.lookupGames(query);
      if (results.length === 0) {
        setSuggestions([]);
        setLookupError(
          "No game found. You can fill in the fields manually.",
        );
        return;
      }
      if (results.length === 1) {
        applySuggestion(results[0]);
      } else {
        setSuggestions(results);
      }
    } catch (err) {
      setLookupError(
        err instanceof Error
          ? err.message
          : "Error during automatic lookup.",
      );
    } finally {
      setIsLookingUp(false);
    }
  };

  const toggleFormPlatform = (label: string) => {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(label)
        ? prev.platforms.filter((p) => p !== label)
        : [...prev.platforms, label],
    }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const rawCover = form.coverUrl.trim();
    const safeCoverUrl = rawCover ? toSafeHttpUrl(rawCover) : null;
    if (rawCover && !safeCoverUrl) {
      setError("Cover URL must start with http:// or https://.");
      return;
    }

    setIsSaving(true);
    try {
      const genres = form.genres
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean);

      if (editingGame) {
        const updated = await adminService.updateGame(editingGame.igdbId, {
          name: form.name.trim(),
          slug: form.slug.trim(),
          coverUrl: safeCoverUrl,
          genres,
          platforms: form.platforms,
          onlineMax: Number(form.onlineMax) || 0,
          offlineMax: Number(form.offlineMax) || 0,
          active: form.active,
        });
        setGames((prev) =>
          prev.map((g) =>
            g.igdbId === editingGame.igdbId ? { ...g, ...updated } : g,
          ),
        );
      } else {
        const created = await adminService.createGame({
          igdbId: Number(form.igdbId),
          name: form.name.trim(),
          slug: form.slug.trim(),
          coverUrl: safeCoverUrl,
          genres,
          platforms: form.platforms,
          onlineMax: Number(form.onlineMax) || 0,
          offlineMax: Number(form.offlineMax) || 0,
          active: form.active,
        });
        setGames((prev) => [created, ...prev]);
      }
      setShowModal(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save game.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (game: AdminGame) => {
    setMutatingId(game.igdbId);
    try {
      const updated = await adminService.updateGame(game.igdbId, {
        active: !game.active,
      });
      setGames((prev) =>
        prev.map((g) => (g.igdbId === game.igdbId ? { ...g, ...updated } : g)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update game.");
    } finally {
      setMutatingId(null);
    }
  };

  const handleDelete = async (game: AdminGame) => {
    setMutatingId(game.igdbId);
    try {
      await adminService.deleteGame(game.igdbId);
      setGames((prev) => prev.filter((g) => g.igdbId !== game.igdbId));
      setConfirmDeleteGame(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete game.",
      );
    } finally {
      setMutatingId(null);
    }
  };

  const safePreviewUrl = toSafeHttpUrl(form.coverUrl);

  return (
    <AdminShell>
      <TopAppBar
        title="Game Catalog"
        subtitle={`${games.filter((g) => g.active).length} active out of ${games.length}`}
        rightAction={
          <Button
            variant="primary"
            size="sm"
            onClick={openCreateModal}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add game
          </Button>
        }
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
        <div className="space-y-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search a game or genre..."
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedPlatform("ALL")}
              className={cn(
                "px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider border transition-all duration-200 shrink-0 cursor-pointer",
                selectedPlatform === "ALL"
                  ? "bg-brand-yellow text-canvas border-brand-yellow font-semibold"
                  : "bg-surface text-text-secondary border-subtle hover:border-text-muted",
              )}
            >
              All
            </button>
            {platforms.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPlatform(p.label)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider border transition-all duration-200 shrink-0 cursor-pointer",
                  selectedPlatform === p.label
                    ? "bg-brand-yellow text-canvas border-brand-yellow font-semibold"
                    : "bg-surface text-text-secondary border-subtle hover:border-text-muted",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorBanner message={error} onRetry={refreshData} />}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-44 rounded-2xl" />
            ))}
          </div>
        ) : filteredGames.length === 0 ? (
          <EmptyState
            icon={<Gamepad2 className="h-5 w-5" />}
            title="No games found"
            description="Add a new game or adjust your filters."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGames.map((game) => {
              const busy = mutatingId === game.igdbId;
              const safeCoverUrl = toSafeHttpUrl(game.coverUrl);
              return (
                <article
                  key={game.igdbId}
                  className={cn(
                    "rounded-2xl bg-card border p-4 flex flex-col gap-4 shadow-card transition-all duration-200",
                    game.active
                      ? "border-subtle"
                      : "border-status-danger/35 opacity-75",
                  )}
                >
                  <div className="flex gap-3.5 min-w-0">
                    <div className="h-24 w-18 rounded-xl overflow-hidden bg-elevated border border-subtle shrink-0">
                      {safeCoverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={safeCoverUrl}
                          alt={game.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-text-muted">
                          <Gamepad2 className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-bold text-base text-text-primary truncate">
                          {game.name}
                        </h3>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md font-mono text-xs font-semibold shrink-0",
                            game.active
                              ? "bg-status-online/15 text-status-online"
                              : "bg-status-danger/15 text-status-danger",
                          )}
                        >
                          {game.active ? "ACTIVE" : "HIDDEN"}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-text-muted truncate">
                        IGDB #{game.igdbId} · {game.genres.join(", ")}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {game.platforms.map((plat) => (
                          <span
                            key={plat}
                            className="px-2 py-0.5 rounded-md bg-surface border border-subtle font-mono text-xs text-text-secondary"
                          >
                            {plat}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-subtle mt-auto">
                    <Button
                      variant={game.active ? "warning" : "success"}
                      size="sm"
                      disabled={busy}
                      onClick={() => handleToggleActive(game)}
                      leftIcon={
                        game.active ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )
                      }
                    >
                      {game.active ? "Hide" : "Enable"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => openEditModal(game)}
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => setConfirmDeleteGame(game)}
                      aria-label={`Delete ${game.name}`}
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

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-canvas/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-card border border-subtle p-6 space-y-4 shadow-card max-h-dvh overflow-y-auto animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-xl text-text-primary">
                {editingGame ? `Edit ${editingGame.name}` : "New game"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="h-9 w-9 rounded-xl bg-surface border border-subtle flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-surface border border-subtle p-3.5 space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                <div className="flex-1">
                  <Input
                    label="IGDB Auto-fill (editable afterwards)"
                    placeholder="e.g. Hollow Knight, Elden Ring, Grand Theft Auto VI..."
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleAutoFill();
                      }
                    }}
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  isLoading={isLookingUp}
                  onClick={() => void handleAutoFill()}
                  leftIcon={<Sparkles className="h-4 w-4 text-brand-yellow" />}
                >
                  Auto-fill
                </Button>
              </div>

              {lookupError && (
                <p className="font-mono text-xs text-status-warning">
                  {lookupError}
                </p>
              )}

              {suggestions.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="font-mono text-xs uppercase tracking-wider text-text-muted">
                    Select a result to apply:
                  </p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {suggestions.map((s) => {
                      const safeSuggestionCover = toSafeHttpUrl(s.coverUrl);
                      return (
                        <button
                          key={`${s.source}-${s.igdbId}-${s.slug}`}
                          type="button"
                          onClick={() => applySuggestion(s)}
                          className="w-full flex items-center gap-3 p-2 rounded-xl bg-card border border-subtle hover:border-brand-yellow text-left transition-all duration-200 cursor-pointer"
                        >
                          <div className="h-12 w-9 rounded-lg bg-elevated overflow-hidden shrink-0 flex items-center justify-center">
                            {safeSuggestionCover ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={safeSuggestionCover}
                                alt={s.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Gamepad2 className="h-4 w-4 text-text-muted" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-display font-bold text-sm text-text-primary truncate">
                              {s.name}
                            </p>
                            <p className="font-mono text-xs text-text-muted truncate">
                              {s.genres.join(", ")} · {s.platforms.join(", ")}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-elevated font-mono text-xs text-text-secondary shrink-0">
                            {s.source}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="IGDB ID"
                type="number"
                required
                disabled={Boolean(editingGame)}
                value={form.igdbId}
                onChange={(e) => setForm({ ...form, igdbId: e.target.value })}
              />
              <Input
                label="Slug"
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
              />
            </div>

            <Input
              label="Game Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />

            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Input
                  label="Cover URL (IGDB / HTTPS)"
                  value={form.coverUrl}
                  onChange={(e) =>
                    setForm({ ...form, coverUrl: e.target.value })
                  }
                />
              </div>
              {safePreviewUrl && (
                <div className="h-14 w-10 rounded-lg bg-elevated border border-subtle overflow-hidden shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={safePreviewUrl}
                    alt={form.name || "Cover"}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
            </div>

            <Input
              label="Genres (comma-separated)"
              required
              value={form.genres}
              onChange={(e) => setForm({ ...form, genres: e.target.value })}
            />

            <div className="space-y-2">
              <p className="font-mono text-xs uppercase tracking-wider text-text-secondary">
                Available Platforms
              </p>
              <div className="flex flex-wrap gap-2">
                {platforms.map((p) => {
                  const selected = form.platforms.some(
                    (fp) => fp.toUpperCase() === p.label.toUpperCase(),
                  );
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleFormPlatform(p.label)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl border font-mono text-xs uppercase transition-all duration-200 cursor-pointer",
                        selected
                          ? "bg-brand-yellow text-canvas border-brand-yellow font-semibold"
                          : "bg-surface text-text-secondary border-subtle",
                      )}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Max Online Players"
                type="number"
                value={form.onlineMax}
                onChange={(e) =>
                  setForm({ ...form, onlineMax: e.target.value })
                }
              />
              <Input
                label="Max Offline Players"
                type="number"
                value={form.offlineMax}
                onChange={(e) =>
                  setForm({ ...form, offlineMax: e.target.value })
                }
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={isSaving}>
                Save
              </Button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDeleteGame)}
        title="Delete this game?"
        description={
          confirmDeleteGame
            ? `Game "${confirmDeleteGame.name}" will be permanently deleted from the catalog.`
            : ""
        }
        confirmLabel="Delete"
        isLoading={
          Boolean(confirmDeleteGame) && mutatingId === confirmDeleteGame?.igdbId
        }
        onCancel={() => setConfirmDeleteGame(null)}
        onConfirm={() => {
          if (confirmDeleteGame) void handleDelete(confirmDeleteGame);
        }}
      />
    </AdminShell>
  );
}
