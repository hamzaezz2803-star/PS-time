"use client";

import { useState } from "react";
import { GestionDepartements } from "@/components/departements/gestion-departements";
import type { OptionSelection } from "@/components/ui/champ-selection";
import { ListeOnglets, PanneauOnglet } from "@/components/ui/onglets";
import { TEXTES_NIVEAUX as textes } from "@/lib/textes/niveaux";
import type { Departement, Niveau, ResponsablePossible } from "@/types";
import { GestionNiveaux } from "./gestion-niveaux";

const BASE = "niveaux";

/** Page Niveaux / Organisation : onglet de l'arbre des unités, onglet des types de niveaux. */
export function OngletsNiveaux({
  unites,
  niveaux,
  nombresEmployes,
  responsables,
  sites,
}: {
  unites: Departement[];
  niveaux: Niveau[];
  nombresEmployes: Record<string, number>;
  responsables: ResponsablePossible[];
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
        <GestionDepartements departements={unites} niveaux={niveaux} nombresEmployes={nombresEmployes} responsables={responsables} sites={sites} />
      </PanneauOnglet>
      <PanneauOnglet base={BASE} id="types" actif={actif}>
        <GestionNiveaux niveaux={niveaux} />
      </PanneauOnglet>
    </div>
  );
}
