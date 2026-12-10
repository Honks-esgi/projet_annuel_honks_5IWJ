"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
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
import { Input } from "@/components/ui/Input";
import { SearchBar } from "@/components/ui/SearchBar";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StateViews";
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

export default function AdminGamesPage() {
  const [games, setGames] = useState<AdminGame[]>([]);
  const [platforms, setPlatforms] = useState<AdminPlatform[]>([]);
  const [search, setSearch] = useState("");
  const [selectedPlatform, setSelectedPlatform] = useState("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [mutatingId, setMutatingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingGame, setEditingGame] = useState<AdminGame | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<GameFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [lookupQuery, setLookupQuery] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<GameLookupSuggestion[]>([]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [gamesList, platformsList] = await Promise.all([
        adminService.listGames(),
        adminService.listPlatforms(),
      ]);
      setGames(gamesList);
      setPlatforms(platformsList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de charger les jeux."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [gamesList, platformsList] = await Promise.all([
          adminService.listGames(),
          adminService.listPlatforms(),
        ]);
        if (active) {
          setGames(gamesList);
          setPlatforms(platformsList);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger les jeux."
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

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return games.filter((g) => {
      const matchesPlatform =
        selectedPlatform === "ALL" ||
        g.platforms.some((p) =>
          p.toUpperCase().includes(selectedPlatform.toUpperCase())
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
    const availableLabels = new Set(platforms.map((p) => p.label.toUpperCase()));
    const matchedPlatforms = s.platforms
      .map((sp) => {
        const match = platforms.find(
          (p) =>
            p.label.toUpperCase() === sp.toUpperCase() ||
            p.key.toUpperCase() === sp.toUpperCase()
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
      platforms: matchedPlatforms.length > 0 ? matchedPlatforms : prev.platforms,
      onlineMax: String(s.onlineMax),
      offlineMax: String(s.offlineMax),
    }));
    setSuggestions([]);
    setLookupError(null);
  };

  const handleAutoFill = async () => {
    const query = (lookupQuery || form.name).trim();
    if (query.length < 2) {
      setLookupError("Entre au moins 2 caractères pour rechercher un jeu.");
      return;
    }
    setIsLookingUp(true);
    setLookupError(null);
    try {
      const results = await adminService.lookupGames(query);
      if (results.length === 0) {
        setSuggestions([]);
        setLookupError("Aucun jeu trouvé. Tu peux remplir les champs manuellement.");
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
          : "Erreur lors de la recherche automatique."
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
          coverUrl: form.coverUrl.trim() || null,
          genres,
          platforms: form.platforms,
          onlineMax: Number(form.onlineMax) || 0,
          offlineMax: Number(form.offlineMax) || 0,
          active: form.active,
        });
        setGames((prev) =>
          prev.map((g) => (g.igdbId === editingGame.igdbId ? updated : g))
        );
      } else {
        const created = await adminService.createGame({
          igdbId: Number(form.igdbId),
          name: form.name.trim(),
          slug: form.slug.trim(),
          coverUrl: form.coverUrl.trim() || null,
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
        err instanceof Error ? err.message : "Erreur lors de l'enregistrement."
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
        prev.map((g) => (g.igdbId === game.igdbId ? updated : g))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de mise à jour.");
    } finally {
      setMutatingId(null);
    }
  };

  const handleDelete = async (game: AdminGame) => {
    setMutatingId(game.igdbId);
    try {
      await adminService.deleteGame(game.igdbId);
      setGames((prev) => prev.filter((g) => g.igdbId !== game.igdbId));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de supprimer ce jeu."
      );
    } finally {
      setMutatingId(null);
    }
  };

  const safePreviewUrl = toSafeHttpUrl(form.coverUrl);

  return (
    <AdminShell>
      <TopAppBar
        title="Catalogue des jeux"
        subtitle={`${games.filter((g) => g.active).length} actifs sur ${games.length}`}
        rightAction={
          <Button
            variant="primary"
            size="sm"
            onClick={openCreateModal}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Ajouter un jeu
          </Button>
        }
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
        <div className="space-y-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Rechercher un jeu ou un genre..."
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedPlatform("ALL")}
              className={cn(
                "px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider border transition-all duration-200 shrink-0 cursor-pointer",
                selectedPlatform === "ALL"
                  ? "bg-brand-yellow text-canvas border-brand-yellow font-semibold"
                  : "bg-surface text-text-secondary border-subtle hover:border-text-muted"
              )}
            >
              Tous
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
                    : "bg-surface text-text-secondary border-subtle hover:border-text-muted"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorBanner message={error} onRetry={loadData} />}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-44 rounded-2xl" />
            ))}
          </div>
        ) : filteredGames.length === 0 ? (
          <EmptyState
            icon={<Gamepad2 className="h-5 w-5" />}
            title="Aucun jeu trouvé"
            description="Ajoute un nouveau jeu ou modifie tes filtres."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGames.map((game) => {
              const busy = mutatingId === game.igdbId;
              return (
                <article
                  key={game.igdbId}
                  className={cn(
                    "rounded-2xl bg-card border p-4 flex flex-col gap-4 shadow-card transition-all duration-200",
                    game.active ? "border-subtle" : "border-status-danger/35 opacity-75"
                  )}
                >
                  <div className="flex gap-3.5 min-w-0">
                    <div className="h-24 w-18 rounded-xl overflow-hidden bg-elevated border border-subtle shrink-0">
                      {game.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={game.coverUrl}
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
                              : "bg-status-danger/15 text-status-danger"
                          )}
                        >
                          {game.active ? "ACTIF" : "MASQUÉ"}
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
                      {game.active ? "Masquer" : "Activer"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => openEditModal(game)}
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    >
                      Éditer
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleDelete(game)}
                      aria-label={`Supprimer ${game.name}`}
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    >
                      Suppr.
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
                {editingGame ? `Modifier ${editingGame.name}` : "Nouveau jeu"}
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
                    label="Pré-remplissage automatique (modifiable ensuite)"
                    placeholder="Ex: Hollow Knight, Elden Ring, Counter-Strike 2..."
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
                  Auto-remplir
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
                    Choisir un résultat à appliquer :
                  </p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {suggestions.map((s) => (
                      <button
                        key={`${s.source}-${s.igdbId}-${s.slug}`}
                        type="button"
                        onClick={() => applySuggestion(s)}
                        className="w-full flex items-center gap-3 p-2 rounded-xl bg-card border border-subtle hover:border-brand-yellow text-left transition-all duration-200 cursor-pointer"
                      >
                        <div className="h-12 w-9 rounded-lg bg-elevated overflow-hidden shrink-0 flex items-center justify-center">
                          {s.coverUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={s.coverUrl}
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
                    ))}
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
              label="Nom du jeu"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />

            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Input
                  label="URL Cover (IGDB / Steam)"
                  value={form.coverUrl}
                  onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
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
              label="Genres (séparés par virgule)"
              required
              value={form.genres}
              onChange={(e) => setForm({ ...form, genres: e.target.value })}
            />

            <div className="space-y-2">
              <p className="font-mono text-xs uppercase tracking-wider text-text-secondary">
                Plateformes disponibles
              </p>
              <div className="flex flex-wrap gap-2">
                {platforms.map((p) => {
                  const selected = form.platforms.some(
                    (fp) => fp.toUpperCase() === p.label.toUpperCase()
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
                          : "bg-surface text-text-secondary border-subtle"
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
                label="Joueurs Online Max"
                type="number"
                value={form.onlineMax}
                onChange={(e) =>
                  setForm({ ...form, onlineMax: e.target.value })
                }
              />
              <Input
                label="Joueurs Offline Max"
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
                Annuler
              </Button>
              <Button type="submit" variant="primary" isLoading={isSaving}>
                Enregistrer
              </Button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
