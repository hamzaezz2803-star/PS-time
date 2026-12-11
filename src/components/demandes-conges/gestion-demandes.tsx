"use client";

import type { ReactNode } from "react";
import { annulerDemandeConge } from "@/app/(connecte)/presence/demandes-conges/actions";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { GestionSaisie } from "@/components/liste/gestion-saisie";
import { TEXTES_DEMANDES } from "@/lib/textes/demandes-conges";
import type { EvenementSaisissable } from "@/types";
import { FormulaireDemande } from "./formulaire-demande";

/** Bouton « Nouvelle demande », message de réussite, fenêtres de demande et d'annulation autour de la liste. */
export function GestionDemandes({ employes, evenements, children }: { employes: EmployeChoisissable[]; evenements: EvenementSaisissable[]; children: ReactNode }) {
  return (
    <GestionSaisie
      textes={TEXTES_DEMANDES}
      actionSupprimer={annulerDemandeConge}
      rendreFormulaire={(proprietes) => <FormulaireDemande employes={employes} evenements={evenements} {...proprietes} />}
    >
      {children}
    </GestionSaisie>
  );
}
