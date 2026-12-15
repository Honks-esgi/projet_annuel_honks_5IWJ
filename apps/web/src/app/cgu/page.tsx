import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageLayout } from "@/components/layout/LegalPageLayout";

export const metadata: Metadata = {
  title: "Conditions générales d'utilisation",
  description:
    "Conditions générales d'utilisation (CGU) du service Honks. Accès, règles de conduite, modération et responsabilité.",
  alternates: { canonical: "/cgu" },
};

export default function CguPage() {
  return (
    <LegalPageLayout
      title="Conditions générales d'utilisation"
      subtitle="Règles d'utilisation (CGU)"
      updatedAt="13 décembre 2026"
    >
      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          1. Objet du service
        </h2>
        <p>
          Honks est un service gratuit permettant à ses utilisateurs de notifier
          leurs amis pour organiser des sessions de jeu vidéo et échanger via
          messagerie directe.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          2. Compte utilisateur
        </h2>
        <p>
          L&apos;inscription requiert des informations exactes et un mot de
          passe conforme à la politique de sécurité. Chaque utilisateur est
          responsable de la confidentialité de ses identifiants.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          3. Règles de conduite et modération
        </h2>
        <p>
          Les utilisateurs s&apos;engagent à ne pas publier de contenus
          illicites, injurieux, diffamatoires ou de spam. L&apos;équipe
          d&apos;administration se réserve le droit de désactiver ou supprimer
          tout compte, session ou honk en cas d&apos;abus.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          4. Disponibilité et données personnelles
        </h2>
        <p>
          Le service est fourni en l&apos;état, sans garantie de disponibilité
          ininterrompue. Le traitement des données personnelles est détaillé dans
          notre{" "}
          <Link
            href="/confidentialite"
            className="text-brand-yellow hover:underline"
          >
            Politique de confidentialité
          </Link>
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
