import type { Metadata } from "next";
import { LegalPageLayout } from "@/components/layout/LegalPageLayout";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Politique de confidentialité RGPD de Honks. Données collectées, finalités, durée de conservation et exercice de vos droits.",
  alternates: { canonical: "/confidentialite" },
};

export default function ConfidentialitePage() {
  return (
    <LegalPageLayout
      title="Politique de confidentialité"
      subtitle="Protection des données (RGPD)"
      updatedAt="13 décembre 2026"
    >
      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          1. Données collectées
        </h2>
        <p>
          Dans le cadre de l&apos;utilisation de Honks (application mobile et
          interface web d&apos;administration), nous traitons uniquement les
          données nécessaires au fonctionnement du service :
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Compte et profil</strong> : adresse email, pseudo, nom et
            prénom, date de naissance (facultative), avatar, mot de passe chiffré
            (bcrypt).
          </li>
          <li>
            <strong>Activité sociale et sessions</strong> : liste d&apos;amis,
            groupes (flocks), jeux favoris, honks envoyés/reçus, participation
            aux sessions, messages directs et statut de présence.
          </li>
          <li>
            <strong>Notifications push</strong> : jeton Expo Push (si activé par
            l&apos;utilisateur).
          </li>
          <li>
            <strong>Cookies techniques</strong> : sur l&apos;espace
            d&apos;administration (<code>/admin</code>), des cookies{" "}
            <code>HttpOnly</code> strictement nécessaires à
            l&apos;authentification sont utilisés. Aucun traceur publicitaire
            n&apos;est déposé sur le site public.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          2. Finalités et base légale
        </h2>
        <p>
          Ces données sont traitées sur la base de l&apos;exécution du service
          (authentification, mise en relation entre amis, notifications temps
          réel et push) et de la sécurité de la plateforme (limitation de débit,
          modération). Elles ne sont jamais vendues ni cédées à des tiers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          3. Durée de conservation
        </h2>
        <p>
          Les données de compte sont conservées tant que le compte est actif.
          Les honks actifs expirent automatiquement selon la durée configurée
          (par défaut 24 h). En cas de suppression du compte, les données
          associées sont effacées.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-xl text-text-primary">
          4. Vos droits (RGPD)
        </h2>
        <p>
          Conformément au RGPD, vous disposez d&apos;un droit d&apos;accès, de
          rectification et de suppression de vos données. Vous pouvez supprimer
          votre compte directement depuis l&apos;application mobile (Paramètres
          → Supprimer le compte) ou contacter :{" "}
          <a
            href="mailto:contact@honks.fr"
            className="text-brand-yellow hover:underline"
          >
            contact@honks.fr
          </a>
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
