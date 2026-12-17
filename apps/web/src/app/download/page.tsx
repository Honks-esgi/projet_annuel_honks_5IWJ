"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronUp, Download } from "lucide-react";
import { ErrorBanner, Skeleton } from "@/components/ui/StateViews";
import type { ApkRelease } from "@/app/api/releases/route";

export default function DownloadPage() {
  const [releases, setReleases] = useState<ApkRelease[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPrevious, setShowPrevious] = useState(true);

  const loadReleases = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/releases");
      const data = (await res.json()) as {
        releases?: ApkRelease[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          data.error || "Impossible de récupérer les versions APK."
        );
      }
      setReleases(data.releases ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de récupérer les versions APK."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/releases");
        const data = (await res.json()) as {
          releases?: ApkRelease[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(
            data.error || "Impossible de récupérer les versions APK."
          );
        }
        if (active) {
          setReleases(data.releases ?? []);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de récupérer les versions APK."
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

  const latestRelease = releases[0] ?? null;
  const previousReleases = releases.slice(1);

  return (
    <div className="min-h-dvh bg-canvas text-text-primary flex flex-col">
      <header className="relative bg-brand-yellow text-canvas pt-6 px-4 sm:px-8 flex flex-col items-center justify-between overflow-hidden">
        <div className="w-full max-w-5xl flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-canvas/80 hover:text-canvas transition-all duration-200"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Présentation</span>
          </Link>
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-canvas/70">
            ANDROID APK
          </span>
        </div>

        <div className="pt-14 pb-8 sm:pt-20 sm:pb-10 text-center">
          <h1
            className="font-display font-extrabold text-6xl sm:text-8xl md:text-9xl tracking-tighter uppercase leading-none text-canvas"
            style={{ animation: 'hero-entrance 400ms cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          >
            HONKS
          </h1>
        </div>

        <div className="relative flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/honk-logo.svg"
            alt=""
            aria-hidden="true"
            className="w-48 sm:w-56 h-auto object-contain opacity-25 select-none pointer-events-none"
          />
          <a
            href="#telecharger"
            aria-label="Descendre vers la section téléchargement"
            className="absolute bottom-3 inline-flex items-center justify-center h-8 w-8 rounded-full text-canvas/70 hover:text-canvas transition-all duration-200"
          >
            <ChevronDown className="h-5 w-5" />
          </a>
        </div>
      </header>

      <main id="telecharger" className="flex-1 bg-canvas">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-8">
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-brand-yellow uppercase tracking-tight">
            TÉLÉCHARGER
          </h2>

          {error && (
            <ErrorBanner
              message={error}
              onRetry={() => void loadReleases()}
              retryLabel="Réessayer"
            />
          )}

          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-16 rounded-none" />
              <Skeleton className="h-14 rounded-none" />
              <Skeleton className="h-14 rounded-none" />
            </div>
          ) : !latestRelease ? (
            <div className="border border-subtle bg-surface/60 px-5 py-6 text-center space-y-2">
              <p className="font-display font-bold text-base text-text-primary">
                Aucun APK publié pour le moment
              </p>
              <p className="font-mono text-xs text-text-muted">
                Les builds Android générés par mobile-apk apparaîtront ici
                automatiquement.
              </p>
            </div>
          ) : (
            <>
              <div
                className="border border-brand-yellow bg-surface/60 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ opacity: 0, animation: 'slide-up 500ms cubic-bezier(0.16, 1, 0.3, 1) 100ms forwards' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 min-w-0">
                  <span className="font-mono text-sm font-semibold text-brand-yellow shrink-0">
                    {latestRelease.version}
                  </span>
                  <span className="font-mono text-xs text-text-muted shrink-0">
                    {latestRelease.date}
                  </span>
                  <span className="text-sm text-text-secondary truncate">
                    {latestRelease.notes}
                  </span>
                </div>

                <a
                  href={latestRelease.downloadUrl}
                  download
                  rel="noopener noreferrer"
                  data-umami-event="apk-download"
                  data-umami-event-version={latestRelease.version}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-brand-yellow text-canvas font-mono text-xs font-semibold uppercase tracking-wider hover:brightness-105 active:scale-95 transition-all duration-200 shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.APK</span>
                </a>
              </div>

              <section className="space-y-1">
                <button
                  type="button"
                  onClick={() => setShowPrevious((prev) => !prev)}
                  aria-expanded={showPrevious}
                  className="w-full flex items-center justify-between py-3 border-b border-subtle text-left cursor-pointer group"
                >
                  <span className="font-mono text-xs uppercase tracking-widest text-text-muted group-hover:text-text-secondary transition-colors">
                    VERSIONS PRÉCÉDENTES
                  </span>
                  {showPrevious ? (
                    <ChevronUp className="h-4 w-4 text-text-muted group-hover:text-text-secondary" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-text-muted group-hover:text-text-secondary" />
                  )}
                </button>

                {showPrevious && (
                  <div className="divide-y divide-subtle">
                    {previousReleases.length === 0 ? (
                      <p className="py-4 font-mono text-xs text-text-muted">
                        Aucune version précédente publiée pour le moment.
                      </p>
                    ) : (
                      previousReleases.map((release, i) => (
                        <div
                          key={release.version}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          style={{ opacity: 0, animation: `stagger-in 300ms cubic-bezier(0.16, 1, 0.3, 1) ${i * 50}ms forwards` }}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-5 min-w-0">
                            <span className="font-mono text-sm font-semibold text-text-primary shrink-0">
                              {release.version}
                            </span>
                            <span className="font-mono text-xs text-text-muted shrink-0">
                              {release.date}
                            </span>
                            <span className="text-sm text-text-secondary truncate">
                              {release.notes}
                            </span>
                          </div>

                          <a
                            href={release.downloadUrl}
                            download
                            rel="noopener noreferrer"
                            data-umami-event="apk-download"
                            data-umami-event-version={release.version}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-surface border border-subtle text-brand-yellow font-mono text-xs font-semibold uppercase tracking-wider hover:border-brand-yellow active:scale-95 transition-all duration-200 shrink-0"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>.APK</span>
                          </a>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      <footer className="py-10 bg-canvas flex flex-col items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/honk-logo.svg"
          alt="Logo HONKS"
          className="h-7 w-7 rounded-md object-contain"
        />
        <p className="font-mono text-xs text-text-muted uppercase tracking-widest">
          HONKS 2026
        </p>
        <nav
          aria-label="Liens légaux"
          className="flex flex-wrap items-center justify-center gap-4 font-mono text-xs text-text-secondary"
        >
          <Link
            href="/mentions-legales"
            className="hover:text-brand-yellow transition-colors"
          >
            Mentions légales
          </Link>
          <Link
            href="/confidentialite"
            className="hover:text-brand-yellow transition-colors"
          >
            Confidentialité
          </Link>
          <Link
            href="/cgu"
            className="hover:text-brand-yellow transition-colors"
          >
            CGU
          </Link>
          <Link
            href="/contact"
            className="hover:text-brand-yellow transition-colors"
          >
            Contact
          </Link>
        </nav>
      </footer>
    </div>
  );
}
