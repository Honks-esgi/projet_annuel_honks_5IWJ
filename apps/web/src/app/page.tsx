import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Clock,
  Download,
  Gamepad2,
  Radio,
  Smartphone,
  Users,
  Zap,
} from "lucide-react";
import { getSiteUrl } from "@/lib/site-url";

const FEATURES = [
  {
    icon: Zap,
    title: "Honks instantanés",
    description:
      "Choisis un jeu, sélectionne tes potes et envoie un Honk avec un timer d'expiration. Zéro blabla, juste une alerte claire.",
  },
  {
    icon: Radio,
    title: "Sessions LIVE",
    description:
      "Vois en un coup d'œil qui a accepté, qui est déjà en partie et rejoins le squad actif en temps réel.",
  },
  {
    icon: Gamepad2,
    title: "Catalogue multi-plateformes",
    description:
      "PC, PS5, Xbox, Switch ou Mobile : retrouve tes jeux favoris et filtre tes amis selon leurs plateformes.",
  },
  {
    icon: BellRing,
    title: "Notifications & Statuts",
    description:
      "Indique si tu es En ligne, Absent ou Ne pas déranger et reçois les notifications push uniquement quand tu es dispo.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Choisis ton jeu",
    detail: "Sélectionne un titre parmi tes favoris ou le catalogue HONKS.",
  },
  {
    step: "02",
    title: "Cible ton squad",
    detail: "Coche les amis que tu veux inviter et fixe une durée limite.",
  },
  {
    step: "03",
    title: "Lance la game",
    detail: "Dès qu'un ami répond HONK !, la session passe en LIVE.",
  },
];

export default function HomeShowcasePage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "HONKS",
    operatingSystem: "Android",
    applicationCategory: "SocialNetworkingApplication",
    description:
      "Honks permet de coordonner rapidement des sessions de jeu entre amis : envoie un Honk, tes amis répondent, la session démarre.",
    url: siteUrl,
    downloadUrl: `${siteUrl}/download`,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "EUR",
    },
  };

  return (
    <div className="min-h-dvh bg-canvas text-text-primary flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur-md border-b border-subtle">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/honk-logo.svg"
              alt="Logo HONKS"
              className="h-9 w-9 rounded-xl object-contain transition-all duration-200 group-hover:scale-105"
            />
            <span className="font-display font-extrabold text-xl tracking-tight text-text-primary">
              HONKS
            </span>
          </Link>

          <nav className="flex items-center gap-3 sm:gap-6">
            <a
              href="#features"
              className="hidden sm:inline-block font-mono text-xs uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors"
            >
              Fonctionnalités
            </a>
            <a
              href="#workflow"
              className="hidden sm:inline-block font-mono text-xs uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors"
            >
              Comment ça marche
            </a>
            <Link
              href="/download"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-yellow text-canvas font-mono text-xs font-semibold uppercase tracking-wider shadow-glow-yellow hover:brightness-105 active:scale-95 transition-all duration-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Télécharger</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6 animate-slide-up">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface border border-subtle">
              <span className="h-2 w-2 rounded-full bg-status-online animate-pulse-live" />
              <span className="font-mono text-xs uppercase tracking-wider text-text-secondary">
                Application Mobile Android
              </span>
            </div>

            <h1 className="font-display font-extrabold text-4xl sm:text-6xl tracking-tight leading-tight text-text-primary">
              Rassemble tes potes.{" "}
              <span className="text-brand-yellow">Lance un Honk.</span> Joue ce
              soir.
            </h1>

            <p className="text-base sm:text-lg text-text-secondary max-w-xl leading-relaxed">
              Fini les &laquo;&nbsp;t&apos;es chaud pour une game ?&nbsp;&raquo;
              perdus dans 5 chats différents. HONKS te permet de proposer une
              partie en un geste, suivre les réponses en direct et démarrer ta
              session.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                href="/download"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-brand-yellow text-canvas font-mono text-xs font-bold uppercase tracking-wider shadow-glow-yellow hover:brightness-105 active:scale-95 transition-all duration-200"
              >
                <Download className="h-4 w-4" />
                <span>Télécharger l&apos;APK Android</span>
              </Link>
              <a
                href="#features"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-elevated text-text-primary border border-subtle font-mono text-xs uppercase tracking-wider hover:border-brand-yellow/50 transition-all duration-200"
              >
                <span>Découvrir l&apos;app</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-sm rounded-3xl bg-surface border border-subtle p-5 shadow-card space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-subtle">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-brand-yellow" />
                  <span className="font-mono text-xs uppercase tracking-wider text-text-secondary">
                    Aperçu Mobile
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-status-online/15 text-status-online font-mono text-xs font-semibold">
                  <span className="h-1.5 w-1.5 rounded-full bg-status-online animate-pulse-live" />
                  LIVE
                </span>
              </div>

              <div className="rounded-2xl bg-card border border-brand-yellow/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-wider text-brand-yellow">
                      Honk reçu · @GOOSE
                    </p>
                    <p className="font-display font-extrabold text-lg text-text-primary">
                      Valorant
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-status-warning/15 text-status-warning font-mono text-xs font-semibold">
                    <Clock className="h-3.5 w-3.5" />
                    14:32
                  </span>
                </div>
                <p className="text-xs text-text-secondary">
                  &laquo; Ranked chill à 5, il nous manque 1 joueur ! &raquo;
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="h-9 rounded-xl bg-brand-yellow text-canvas font-mono text-xs font-bold uppercase flex items-center justify-center">
                    HONK !
                  </div>
                  <div className="h-9 rounded-xl bg-elevated border border-subtle text-text-secondary font-mono text-xs uppercase flex items-center justify-center">
                    NO HONK
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-card border border-subtle p-4 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-display font-bold text-sm text-text-primary">
                    Rocket League · 3v3
                  </p>
                  <div className="flex items-center gap-1.5 font-mono text-xs text-text-muted">
                    <Users className="h-3.5 w-3.5 text-status-online" />
                    <span>3 joueurs prêts</span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-status-online/15 text-status-online font-mono text-xs font-semibold">
                  EN COURS
                </span>
              </div>
            </div>
          </div>
        </section>

        <section
          id="features"
          className="border-t border-subtle bg-surface/40 py-16 sm:py-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="space-y-2 max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-brand-yellow">
                Fonctionnalités
              </p>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-text-primary">
                Pensé pour lancer des parties plus vite
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.title}
                    className="rounded-3xl bg-card border border-subtle p-5 space-y-3 shadow-card"
                  >
                    <div className="h-11 w-11 rounded-2xl bg-elevated border border-subtle flex items-center justify-center">
                      <Icon className="h-5 w-5 text-brand-yellow" />
                    </div>
                    <h3 className="font-display font-extrabold text-lg text-text-primary">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-text-secondary leading-relaxed">
                      {feat.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="workflow" className="py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="space-y-2">
              <p className="font-mono text-xs uppercase tracking-widest text-brand-yellow">
                3 étapes
              </p>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-text-primary">
                Comment ça marche
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-3xl bg-card border border-subtle p-6 space-y-2"
                >
                  <span className="font-mono text-xs font-semibold text-brand-yellow">
                    ÉTAPE {item.step}
                  </span>
                  <h3 className="font-display font-extrabold text-xl text-text-primary">
                    {item.title}
                  </h3>
                  <p className="text-sm text-text-secondary">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <div className="rounded-3xl bg-brand-yellow text-canvas p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-canvas/80">
                Disponible sur Android
              </p>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl">
                Prêt à honker avec ton groupe ?
              </h2>
              <p className="text-sm text-canvas/80 max-w-xl">
                Télécharge la dernière version (.APK) et accède à
                l&apos;historique des releases directement sur la page dédiée.
              </p>
            </div>
            <Link
              href="/download"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-canvas text-brand-yellow font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all duration-200 shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>Aller vers /download</span>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-subtle py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/honk-logo.svg"
              alt="Logo HONKS"
              className="h-7 w-7 rounded-md object-contain"
            />
            <span className="font-mono text-xs text-text-muted uppercase tracking-widest">
              HONKS 2026
            </span>
          </div>
          <nav
            aria-label="Navigation pied de page"
            className="flex flex-wrap items-center justify-center gap-5 font-mono text-xs uppercase tracking-wider text-text-secondary"
          >
            <Link
              href="/download"
              className="hover:text-brand-yellow transition-colors"
            >
              Télécharger l&apos;APK
            </Link>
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
