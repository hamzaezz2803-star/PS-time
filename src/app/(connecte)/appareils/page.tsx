import type { Metadata } from "next";
import { Suspense } from "react";
import { GestionBadgeuses } from "@/components/badgeuses/gestion-badgeuses";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { reseauxDuServeur } from "@/lib/donnees/badgeuses";
import { listerBadgeusesConnues } from "@/lib/donnees/badgeuses-gestion";
import { listerDepartements } from "@/lib/donnees/departements";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { TEXTES_APPAREILS as textes } from "@/lib/textes/appareils";

export const metadata: Metadata = { title: textes.titrePage };

/** Appareils > Badgeuses : badgeuses reliées (ADMS, en base) et détection sur le réseau local (rien en base). */
export default function PageAppareils() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <Suspense
        fallback={
          <>
            <EnTetePage titre={textes.titrePage} />
            <Chargement message={textes.chargement} />
          </>
        }
      >
        <ContenuAppareils />
      </Suspense>
    </div>
  );
}

/** Page sans contenu : titre et message. */
function PageEnErreur({ message }: { message: string }) {
  return (
    <>
      <EnTetePage titre={textes.titrePage} />
      <MessageErreur message={message} className="text-base" />
    </>
  );
}

async function ContenuAppareils() {
  // Réservé au super administrateur : vérifié ici et dans chaque action, jamais seulement dans le menu.
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.estSuperAdmin) return <PageEnErreur message={textes.droits} />;
  let connues, departements;
  try {
    [connues, departements] = await Promise.all([listerBadgeusesConnues(), listerDepartements()]);
  } catch (erreur) {
    console.error("Échec de la lecture des badgeuses", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <PageEnErreur message={textes.messages.echec} />;
  }
  return <GestionBadgeuses rechercheImpossible={reseauxDuServeur().length === 0} connues={connues} departements={departements} />;
}
