"use client";

import { useState } from "react";
import { GestionDepartements } from "@/components/departements/gestion-departements";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import type { OptionSelection } from "@/components/ui/champ-selection";
import { ListeOnglets, PanneauOnglet } from "@/components/ui/onglets";
import { TEXTES_NIVEAUX as textes } from "@/lib/textes/niveaux";
import type { Departement, Niveau } from "@/types";
import { GestionNiveaux } from "./gestion-niveaux";

const BASE = "niveaux";

/** Page Niveaux / Organisation : onglet de l'arbre des unités, onglet des types de niveaux. */
export function OngletsNiveaux({
  unites,
  niveaux,
  nombresEmployes,
  employes,
  sites,
}: {
  unites: Departement[];
  niveaux: Niveau[];
  nombresEmployes: Record<string, number>;
  /** Employés en poste, responsables possibles. */
  employes: EmployeChoisissable[];
  sites: OptionSelection[];
}) {
  const [actif, setActif] = useState("structure");
  const onglets = [
    { id: "structure", libelle: textes.onglets.structure },
    { id: "types", libelle: textes.onglets.types },
  ];
  return (
    <div>
      <ListeOnglets base={BASE} onglets={onglets} actif={actif} onChanger={setActif} libelle={textes.onglets.libelle} />
      <PanneauOnglet base={BASE} id="structure" actif={actif}>
        <GestionDepartements departements={unites} niveaux={niveaux} nombresEmployes={nombresEmployes} employes={employes} sites={sites} />
      </PanneauOnglet>
      <PanneauOnglet base={BASE} id="types" actif={actif}>
        <GestionNiveaux niveaux={niveaux} />
      </PanneauOnglet>
    </div>
  );
}
