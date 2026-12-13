"use client";

import { useMemo } from "react";
import { Building2, PowerOff, UsersRound } from "lucide-react";
import { desactiverDepartement, reactiverDepartement, supprimerDepartement } from "@/app/(connecte)/administration/niveaux/actions";
import { GestionArbre } from "@/components/arbre/gestion-arbre";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import type { OptionSelection } from "@/components/ui/champ-selection";
import { Pastille } from "@/components/ui/pastille";
import { TEXTES_DEPARTEMENTS } from "@/lib/textes/departements";
import type { Departement, Niveau } from "@/types";
import { FormulaireDepartement } from "./formulaire-departement";

const TEXTES = { ...TEXTES_DEPARTEMENTS.formulaire, ...TEXTES_DEPARTEMENTS.arbre };
/** Une unité qui en regroupe d'autres est un bâtiment ; une unité simple, une équipe. */
const ICONES = { parent: Building2, enfant: UsersRound };
const ETAT = { textesDesactiver: TEXTES_DEPARTEMENTS.desactivation, textesReactiver: TEXTES_DEPARTEMENTS.reactivation, desactiver: desactiverDepartement, reactiver: reactiverDepartement };

/** Structure de l'organisation en arbre : niveau et responsable de chaque unité ; tout se modifie en fenêtre. */
export function GestionDepartements({
  departements,
  niveaux,
  nombresEmployes,
  employes,
  sites,
}: {
  departements: Departement[];
  niveaux: Niveau[];
  nombresEmployes: Record<string, number>;
  employes: EmployeChoisissable[];
  sites: OptionSelection[];
}) {
  const nomsNiveaux = useMemo(() => new Map(niveaux.map(({ id, nom }) => [id, nom])), [niveaux]);
  const nomsEmployes = useMemo(() => new Map(employes.map(({ id, nomComplet }) => [id, nomComplet])), [employes]);
  const responsable = (unite: Departement) => (unite.responsableId ? nomsEmployes.get(unite.responsableId) : undefined);

  return (
    <GestionArbre
      elements={departements}
      textes={TEXTES}
      icones={ICONES}
      nombresEmployes={nombresEmployes}
      cumulerSousElements
      etat={ETAT}
      texteRecherche={(unite) => `${unite.nom} ${unite.code} ${responsable(unite) ?? ""}`}
      detail={(unite) => (
        <span className="flex items-center gap-3">
          {!unite.estActif && (
            <>
              <PowerOff className="size-4 sm:hidden" role="img" aria-label={TEXTES.desactivee} />
              <span className="hidden sm:inline">
                <Pastille ton="neutre">{TEXTES.desactivee}</Pastille>
              </span>
            </>
          )}
          <span className="hidden w-24 truncate sm:inline">{nomsNiveaux.get(unite.niveauId)}</span>
          <span className="hidden w-44 truncate md:inline">{responsable(unite) ?? TEXTES.sansResponsable}</span>
        </span>
      )}
      actionSupprimer={supprimerDepartement}
      rendreFormulaire={({ element, parentId, optionsParent, onTermine, onAnnuler }) => (
        <FormulaireDepartement departement={element} parentId={parentId} departements={departements} optionsParent={optionsParent} niveaux={niveaux} employes={employes} sites={sites} onTermine={onTermine} onAnnuler={onAnnuler} />
      )}
    />
  );
}
