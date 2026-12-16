import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Syne, IBM_Plex_Mono } from "next/font/google";
import { getSiteUrl } from "@/lib/site-url";
import { UmamiScript } from "@/components/UmamiScript";
import { CookieBanner } from "@/components/CookieBanner";
import "./globals.css";

const syne = Syne({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-syne",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "HONKS | Qui est dispo ce soir ?",
    template: "%s | HONKS",
  },
  description:
    "Honks permet de coordonner rapidement des sessions de jeu entre amis. Envoie un Honk, tes amis répondent, la session démarre.",
  applicationName: "HONKS",
  keywords: [
    "Honks",
    "gaming",
    "session de jeu",
    "amis",
    "application mobile",
    "lfg",
    "multiplayer",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: siteUrl,
    siteName: "HONKS",
    title: "HONKS | Qui est dispo ce soir ?",
    description:
      "Envoie un Honk à tes amis pour lancer une session de jeu en quelques secondes.",
    images: [
      {
        url: "/android-chrome-512x512.png",
        width: 512,
        height: 512,
        alt: "Logo HONKS",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "HONKS | Qui est dispo ce soir ?",
    description:
      "Envoie un Honk à tes amis pour lancer une session de jeu en quelques secondes.",
    images: ["/android-chrome-512x512.png"],
  },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#12131A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${syne.variable} ${ibmPlexMono.variable}`}>
      <body className="bg-canvas text-text-primary font-sans antialiased selection:bg-brand-yellow selection:text-canvas">
        <UmamiScript />
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
