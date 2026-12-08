"use client";

import type { ReactNode } from "react";
import { supprimerAbsence } from "@/app/(connecte)/exceptions/absences/actions";
import type { GroupeChoisissable } from "@/components/employes/choix-cible-employes";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { GestionSaisie } from "@/components/liste/gestion-saisie";
import type { ElementArbre } from "@/lib/metier/arbre";
import { TEXTES_ABSENCES } from "@/lib/textes/absences";
import type { AbsenceListe, EvenementSaisissable } from "@/types";
import { FormulaireAbsence } from "./formulaire-absence";
import { ModificationAbsence } from "./modification-absence";

/** Bouton « Nouvel événement », message de réussite et fenêtres (saisie, modification, suppression) autour de la liste. */
export function GestionAbsences({
  absences,
  employes,
  groupes,
  departements,
  evenements,
  children,
}: {
  absences: AbsenceListe[];
  employes: EmployeChoisissable[];
  groupes: GroupeChoisissable[];
  departements: ElementArbre[];
  evenements: EvenementSaisissable[];
  children: ReactNode;
}) {
  return (
    <GestionSaisie
      textes={TEXTES_ABSENCES}
      actionSupprimer={supprimerAbsence}
      rendreFormulaire={(proprietes) => <FormulaireAbsence employes={employes} groupes={groupes} departements={departements} evenements={evenements} {...proprietes} />}
      rendreModification={(id, proprietes) => {
        const absence = absences.find((candidate) => candidate.id === id);
        return absence ? <ModificationAbsence absence={absence} evenements={evenements} {...proprietes} /> : null;
      }}
    >
      {children}
    </GestionSaisie>
  );
}
