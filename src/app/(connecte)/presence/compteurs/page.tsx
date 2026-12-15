import type { Metadata } from "next";
import { Suspense } from "react";
import { BookOpen } from "lucide-react";
import { FournisseurCodesEvenements } from "@/components/compteurs/contexte-codes";
import { OngletsCompteurs } from "@/components/compteurs/onglets-compteurs";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { CHEMIN_DOCUMENTATION_COMPTEURS } from "@/lib/constantes";
import { listerAffectationsCompteurs } from "@/lib/donnees/affectations-compteurs";
import { listerCompteurs } from "@/lib/donnees/compteurs";
import { listerCodesCompteurs } from "@/lib/donnees/compteurs-contexte";
import { listerDepartements } from "@/lib/donnees/departements";
import { listerEmployesSelection, listerGroupes } from "@/lib/donnees/groupes";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { peutAcceder } from "@/lib/metier/droits";
import { TEXTES_COMPTEURS as textes } from "@/lib/textes/compteurs";
import { TEXTES_DOCUMENTATION_COMPTEURS } from "@/lib/textes/documentation-compteurs";

export const metadata: Metadata = { title: textes.titrePage };

export default function PageCompteurs() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <EnTetePage titre={textes.titrePage} />
        {/* Nouvel onglet : la documentation reste ouverte pendant la saisie d'un compteur. */}
        <a
          href={CHEMIN_DOCUMENTATION_COMPTEURS}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-bordure-champ bg-surface px-4 text-base font-semibold text-texte shadow-carte hover:bg-fond focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire lg:min-h-10"
        >
          <BookOpen className="size-4 text-primaire" aria-hidden="true" />
          <span>
            {TEXTES_DOCUMENTATION_COMPTEURS.bouton}
            <span className="sr-only">{TEXTES_DOCUMENTATION_COMPTEURS.nouvelOnglet}</span>
          </span>
        </a>
      </div>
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
