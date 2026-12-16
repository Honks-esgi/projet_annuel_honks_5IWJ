import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageLayout } from "@/components/layout/LegalPageLayout";

export const metadata: Metadata = {
  title: "Contact & Exercice des droits RGPD",
  description:
    "Contacter l'équipe Honks et exercer vos droits RGPD (accès, rectification, suppression, portabilité des données).",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <LegalPageLayout
      title="Contact & Droits RGPD"
      subtitle="Support & Protection des données"
      updatedAt="16 décembre 2026"
    >
      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          1. Contacter l&apos;équipe Honks
        </h2>
        <p>
          Pour toute question relative au service, à un signalement ou à
          l&apos;exercice de vos droits (accès, rectification, portabilité,
          effacement), vous pouvez écrire à :{" "}
          <a
            href="mailto:contact@honks.fr"
            className="text-brand-yellow underline hover:opacity-80"
          >
            contact@honks.fr
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          2. Export et suppression depuis l&apos;application
        </h2>
        <p>
          Conformément aux articles 15, 17 et 20 du RGPD, vous pouvez exporter
          vos données personnelles au format JSON ou supprimer définitivement
          votre compte directement depuis l&apos;application mobile dans{" "}
          <strong className="text-text-primary">Paramètres</strong>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          3. Réclamation auprès de la CNIL
        </h2>
        <p>
          Si vous estimez que vos droits ne sont pas respectés après nous avoir
          contactés, vous pouvez adresser une réclamation à la{" "}
          <a
            href="https://www.cnil.fr"
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-yellow underline hover:opacity-80"
          >
            CNIL
          </a>
          . Consultez également notre{" "}
          <Link
            href="/confidentialite"
            className="text-brand-yellow underline hover:opacity-80"
          >
            Politique de confidentialité
          </Link>
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
