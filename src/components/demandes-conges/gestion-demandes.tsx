"use client";

import type { ReactNode } from "react";
import { annulerDemandeConge, creerDemandeConge } from "@/app/(connecte)/presence/demandes-conges/actions";
import { annulerMaDemande, envoyerMaDemande } from "@/app/pointage/demandes/actions";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { GestionSaisie } from "@/components/liste/gestion-saisie";
import { TEXTES_DEMANDES } from "@/lib/textes/demandes-conges";
import type { EvenementSaisissable } from "@/types";
import { FormulaireDemande } from "./formulaire-demande";

const TEXTES_EMPLOYE = { ...TEXTES_DEMANDES, confirmerSuppression: TEXTES_DEMANDES.mesDemandes.confirmerSuppression };

/**
 * Bouton « Nouvelle demande », message de réussite, fenêtres de demande et d'annulation autour de la liste.
 * `employes` null : l'employé connecté demande pour lui-même.
 */
export function GestionDemandes({ employes, evenements, children }: { employes: EmployeChoisissable[] | null; evenements: EvenementSaisissable[]; children: ReactNode }) {
  return (
    <GestionSaisie
      textes={employes ? TEXTES_DEMANDES : TEXTES_EMPLOYE}
      actionSupprimer={employes ? annulerDemandeConge : annulerMaDemande}
      rendreFormulaire={(proprietes) => <FormulaireDemande actionEnvoyer={employes ? creerDemandeConge : envoyerMaDemande} employes={employes} evenements={evenements} {...proprietes} />}
    >
      {children}
    </GestionSaisie>
  );
}
