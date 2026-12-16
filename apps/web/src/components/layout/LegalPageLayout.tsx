import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface LegalPageLayoutProps {
  title: string;
  subtitle: string;
  updatedAt: string;
  children: ReactNode;
}

export function LegalPageLayout({
  title,
  subtitle,
  updatedAt,
  children,
}: LegalPageLayoutProps) {
  return (
    <div className="min-h-dvh bg-canvas text-text-primary flex flex-col">
      <header className="border-b border-subtle bg-canvas/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-text-secondary hover:text-brand-yellow transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Accueil</span>
          </Link>
          <Link
            href="/download"
            className="font-mono text-xs uppercase tracking-wider text-brand-yellow hover:underline"
          >
            Télécharger l&apos;APK
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
        <div className="space-y-3 border-b border-subtle pb-8">
          <p className="font-mono text-xs uppercase tracking-widest text-brand-yellow">
            {subtitle}
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight">
            {title}
          </h1>
          <p className="font-mono text-xs text-text-muted">
            Dernière mise à jour : {updatedAt}
          </p>
        </div>

        <div className="space-y-8 text-sm sm:text-base text-text-secondary leading-relaxed">
          {children}
        </div>
      </main>

      <footer className="border-t border-subtle py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-mono text-xs text-text-muted uppercase tracking-widest">
            HONKS 2026
          </span>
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
        </div>
      </footer>
    </div>
  );
}
