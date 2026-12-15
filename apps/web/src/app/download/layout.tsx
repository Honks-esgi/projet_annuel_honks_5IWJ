import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Télécharger l'APK Android",
  description:
    "Télécharge la dernière version (.APK) de l'application mobile Honks et accède à l'historique des builds Android.",
  alternates: { canonical: "/download" },
};

export default function DownloadLayout({ children }: { children: ReactNode }) {
  return children;
}
