import type { Metadata } from "next";
import { Suspense } from "react";
import { FournisseurCodesEvenements } from "@/components/compteurs/contexte-codes";
import { OngletsCompteurs } from "@/components/compteurs/onglets-compteurs";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { listerAffectationsCompteurs } from "@/lib/donnees/affectations-compteurs";
import { listerCompteurs } from "@/lib/donnees/compteurs";
import { listerCodesCompteurs } from "@/lib/donnees/compteurs-contexte";
import { listerDepartements } from "@/lib/donnees/departements";
import { listerEmployesSelection, listerGroupes } from "@/lib/donnees/groupes";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { peutAcceder } from "@/lib/metier/droits";
import { TEXTES_COMPTEURS as textes } from "@/lib/textes/compteurs";

export const metadata: Metadata = { title: textes.titrePage };

export default function PageCompteurs() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <EnTetePage titre={textes.titrePage} />
      <Suspense fallback={<Chargement message={textes.chargement} />}>
        <ContenuCompteurs />
      </Suspense>
    </div>
  );
}

async function ContenuCompteurs() {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutAcceder(utilisateur, "compteurs")) return <MessageErreur message={textes.droits} className="text-base" />;
  const [compteurs, codes, affectations, employes, groupes, departements] = await Promise.all([
    listerCompteurs(),
    listerCodesCompteurs(),
    listerAffectationsCompteurs(),
    listerEmployesSelection(),
    listerGroupes(),
    listerDepartements(),
  ]);
  return (
    <FournisseurCodesEvenements liste={codes}>
      <OngletsCompteurs affectations={affectations} choix={{ compteurs, employes, groupes, departements }} />
    </FournisseurCodesEvenements>
  );
}
