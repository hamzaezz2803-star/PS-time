"use client";

import { useState } from "react";
import { ListeOnglets, PanneauOnglet } from "@/components/ui/onglets";
import { TEXTES_AFFECTATIONS_COMPTEURS as textes } from "@/lib/textes/affectations-compteurs";
import type { AffectationCompteur } from "@/types";
import { AffectationsCompteurs } from "./affectations-compteurs";
import type { ChoixAffectation } from "./formulaire-affectation-compteur";
import { GestionCompteurs } from "./gestion-compteurs";

const BASE = "compteurs";
const ONGLETS = [
  { id: "compteurs", libelle: textes.onglets.compteurs },
  { id: "affectations", libelle: textes.onglets.affectations },
];

/** Gestion des compteurs : la liste des compteurs, puis à qui ils s'appliquent. */
export function OngletsCompteurs({ affectations, choix }: { affectations: AffectationCompteur[]; choix: ChoixAffectation }) {
  const [actif, setActif] = useState("compteurs");
  return (
    <div>
      <ListeOnglets base={BASE} onglets={ONGLETS} actif={actif} onChanger={setActif} libelle={textes.onglets.libelle} />
      <PanneauOnglet base={BASE} id="compteurs" actif={actif}>
        {actif === "compteurs" && <GestionCompteurs compteurs={choix.compteurs} />}
      </PanneauOnglet>
      <PanneauOnglet base={BASE} id="affectations" actif={actif}>
        {actif === "affectations" && <AffectationsCompteurs affectations={affectations} choix={choix} />}
      </PanneauOnglet>
    </div>
  );
}
