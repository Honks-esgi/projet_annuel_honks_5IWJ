import type { Metadata } from "next";
import { LegalPageLayout } from "@/components/layout/LegalPageLayout";

export const metadata: Metadata = {
  title: "Mentions légales",
  description:
    "Mentions légales du service Honks. Éditeur, responsable de publication, hébergement et propriété intellectuelle.",
  alternates: { canonical: "/mentions-legales" },
};

export default function MentionsLegalesPage() {
  return (
    <LegalPageLayout
      title="Mentions légales"
      subtitle="Informations légales (LCEN)"
      updatedAt="13 décembre 2026"
    >
      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          1. Éditeur du service
        </h2>
        <p>
          Le site <strong>honks.fr</strong> et l&apos;application mobile{" "}
          <strong>Honks</strong> sont édités dans le cadre du projet annuel
          ESGI 5IWJ par :
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Florent Grondin</li>
          <li>Jordan Sankare</li>
          <li>Louis-Martin Vanderlynden</li>
        </ul>
        <p>
          Contact :{" "}
          <a
            href="mailto:contact@honks.fr"
            className="text-brand-yellow hover:underline"
          >
            contact@honks.fr
          </a>
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          2. Hébergement
        </h2>
        <p>
          Le nom de domaine et l&apos;infrastructure serveur (API et base de
          données) sont hébergés par :
        </p>
        <p className="font-mono text-xs bg-card border border-subtle rounded-xl p-4 text-text-primary">
          OVH SAS (OVHcloud), 2 rue Kellermann, 59100 Roubaix, France,{" "}
          <a
            href="https://www.ovhcloud.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-yellow hover:underline"
          >
            https://www.ovhcloud.com
          </a>
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          3. Propriété intellectuelle
        </h2>
        <p>
          Les éléments visuels, logos, textes et codes sources propres à Honks
          appartiennent à leurs auteurs respectifs. Les jaquettes et métadonnées
          de jeux affichées via l&apos;intégration IGDB restent la propriété de
          leurs ayants droit.
        </p>
      </section>
    </LegalPageLayout>
  );
}
