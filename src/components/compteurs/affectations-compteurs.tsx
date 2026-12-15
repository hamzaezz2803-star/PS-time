"use client";

import { Gauge } from "lucide-react";
import { supprimerAffectationCompteur } from "@/app/(connecte)/presence/compteurs/affectations-actions";
import { COLONNE_CIBLE, COLONNE_PERIODE } from "@/components/employes/colonnes-cible";
import { JoursSemaine } from "@/components/horaire-dynamique/jours-semaine";
import { GestionListe, type ColonneListe } from "@/components/liste/gestion-liste";
import { REGLES_CIBLEES_PAR_PAGE } from "@/lib/constantes";
import { nomCourt } from "@/lib/metier/compteurs/format";
import { TEXTES_AFFECTATIONS_COMPTEURS as textes } from "@/lib/textes/affectations-compteurs";
import type { AffectationCompteur } from "@/types";
import { FormulaireAffectationCompteur, type ChoixAffectation } from "./formulaire-affectation-compteur";

const COLONNES: ColonneListe<AffectationCompteur>[] = [
  {
    titre: textes.colonnes.compteur,
    rendu: (affectation) => (
      <span className="flex items-center gap-2">
        <span className="rounded bg-canevas px-1.5 py-0.5 font-mono text-sm font-semibold text-marine">{nomCourt(affectation.nomCourt, "V")}</span>
        {affectation.compteur}
      </span>
    ),
  },
  COLONNE_CIBLE,
  { titre: textes.colonnes.jours, estSecondaire: true, rendu: (affectation) => <JoursSemaine jours={affectation.jours} /> },
  COLONNE_PERIODE,
];

/** À qui et quels jours chaque compteur s'applique. */
export function AffectationsCompteurs({ affectations, choix }: { affectations: AffectationCompteur[]; choix: ChoixAffectation }) {
  return (
    <GestionListe
      elements={affectations}
      colonnes={COLONNES}
      textes={textes}
      icone={Gauge}
      rendreFormulaire={(proprietes) => <FormulaireAffectationCompteur {...proprietes} choix={choix} />}
      actionSupprimer={supprimerAffectationCompteur}
      parPage={REGLES_CIBLEES_PAR_PAGE}
    />
  );
}
