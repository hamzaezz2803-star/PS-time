import type { Metadata } from "next";
import { Suspense } from "react";
import { GestionAutorisations } from "@/components/badgeuses/gestion-autorisations";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { listerAutorisations, listerBadgeusesChoisissables } from "@/lib/donnees/badgeuses-autorisations";
import { listerDepartements } from "@/lib/donnees/departements";
import { listerEmployesSelection, listerGroupes } from "@/lib/donnees/groupes";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";

export const metadata: Metadata = { title: textes.titrePage };

/** Appareils > Autorisations : qui peut pointer sur quelle badgeuse, et de quand à quand. */
export default function PageAutorisations() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <EnTetePage titre={textes.titrePage} />
      <Suspense fallback={<Chargement message={textes.chargement} />}>
        <ContenuAutorisations />
      </Suspense>
    </div>
  );
}

const charger = () => Promise.all([listerAutorisations(), listerBadgeusesChoisissables(), listerEmployesSelection(), listerGroupes(), listerDepartements()]);

async function ContenuAutorisations() {
  // Réservé au super administrateur : vérifié ici et dans chaque action, jamais seulement dans le menu.
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.estSuperAdmin) return <MessageErreur message={textes.droits} className="text-base" />;
  let donnees;
  try {
    donnees = await charger();
  } catch (erreur) {
    console.error("Échec de la lecture des autorisations de pointage", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <MessageErreur message={textes.echec} className="text-base" />;
  }
  const [autorisations, badgeuses, employes, groupes, departements] = donnees;
  return <GestionAutorisations autorisations={autorisations} choix={{ badgeuses, employes, groupes, departements }} />;
}
