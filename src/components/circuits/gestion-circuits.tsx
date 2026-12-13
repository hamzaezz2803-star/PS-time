"use client";

import { Route } from "lucide-react";
import { supprimerCircuit } from "@/app/(connecte)/administration/circuits/actions";
import { GestionListe, type ColonneListe } from "@/components/liste/gestion-liste";
import type { OptionSelection } from "@/components/ui/champ-selection";
import { optionsArbre } from "@/lib/metier/arbre";
import { estCircuitParDefaut } from "@/lib/metier/circuits";
import { nomDuCircuit, TEXTES_CIRCUITS as textes } from "@/lib/textes/circuits";
import type { CircuitValidation, Departement, ResponsablePossible } from "@/types";
import { ApercuCircuit } from "./apercu-circuit";
import { FormulaireCircuit, type CircuitNomme } from "./formulaire-circuit";
import { SuiteSignatures } from "./suite-signatures";

/** Circuits de validation à gauche, aperçu des signataires à droite (en dessous sur petit écran). */
export function GestionCircuits({ circuits, unites, demandes, comptes }: {
  circuits: CircuitValidation[];
  unites: Departement[];
  demandes: OptionSelection[];
  comptes: ResponsablePossible[];
}) {
  const nommes: CircuitNomme[] = circuits.map((circuit) => ({ ...circuit, nom: nomDuCircuit(circuit) }));
  const inactives = new Set(unites.filter(({ estActif }) => !estActif).map(({ id }) => id));
  const optionsUnites = optionsArbre(unites);
  const actives = optionsUnites.filter(({ valeur }) => !inactives.has(valeur));

  const colonnes: ColonneListe<CircuitNomme>[] = [
    {
      titre: textes.colonnes.circuit,
      rendu: (circuit) => (
        <span className="flex min-w-0 flex-col py-1">
          <span>{circuit.nom}</span>
          <span className="md:hidden"><SuiteSignatures etapes={circuit.etapes} comptes={comptes} /></span>
        </span>
      ),
    },
    { titre: textes.colonnes.etapes, estSecondaire: true, rendu: (circuit) => <SuiteSignatures etapes={circuit.etapes} comptes={comptes} /> },
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <GestionListe
        elements={nommes}
        colonnes={colonnes}
        textes={textes}
        icone={Route}
        rendreFormulaire={(proprietes) => (
          <FormulaireCircuit
            {...proprietes}
            etapesParDefaut={nommes.find(estCircuitParDefaut)?.etapes ?? []}
            unites={optionsUnites.filter(({ valeur }) => !inactives.has(valeur) || valeur === proprietes.element?.departementId)}
            demandes={demandes}
            comptes={comptes}
          />
        )}
        actionSupprimer={supprimerCircuit}
        peutSupprimer={(circuit) => !estCircuitParDefaut(circuit)}
      />
      <ApercuCircuit circuits={nommes} unites={unites} optionsUnites={actives} demandes={demandes} comptes={comptes} />
    </div>
  );
}
