"use client";

import { useState } from "react";
import { ChampSelection, type OptionSelection } from "@/components/ui/champ-selection";
import { Pastille } from "@/components/ui/pastille";
import { circuitApplicable, resoudreEtapes, type EtapeResolue } from "@/lib/metier/circuits";
import { signatairesDeLUnite } from "@/lib/metier/hierarchie";
import { TEXTES_CIRCUITS as textes } from "@/lib/textes/circuits";
import { lireNiveaux } from "@/lib/metier/hierarchie";
import type { Departement, ResponsablePossible } from "@/types";
import type { CircuitNomme } from "./formulaire-circuit";

/** « Qui signera ? » : circuit retenu et signataires réels pour une unité et une demande. */
export function ApercuCircuit({ circuits, unites, optionsUnites, demandes, comptes }: {
  circuits: CircuitNomme[];
  unites: Departement[];
  optionsUnites: OptionSelection[];
  demandes: OptionSelection[];
  comptes: ResponsablePossible[];
}) {
  const [choixUnite, setChoixUnite] = useState("");
  const [evenementId, setEvenementId] = useState("");
  // L'unité choisie peut avoir disparu depuis : on revient à la première.
  const uniteId = optionsUnites.some(({ valeur }) => valeur === choixUnite) ? choixUnite : (optionsUnites[0]?.valeur ?? "");
  const actifs = new Map(comptes.filter(({ estActif }) => estActif).map(({ id, nom }) => [id, nom]));
  const idsActifs = new Set(actifs.keys());
  const niveaux = new Map(comptes.map(({ id, niveauxSignature }) => [id, lireNiveaux(niveauxSignature)]));
  const circuit = uniteId ? circuitApplicable(circuits, unites, uniteId, evenementId || null) : undefined;
  const etapes = circuit ? resoudreEtapes(circuit.etapes, signatairesDeLUnite(unites, uniteId, idsActifs, niveaux), idsActifs) : [];
  const nomDe = (etape: EtapeResolue) => (etape.par === "compte" ? (actifs.get(etape.compteId) ?? "") : etape.par === "admin" ? textes.apercu.admin : textes.apercu.passee);

  return (
    <section aria-labelledby="titre-apercu" className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte sm:p-5 lg:self-start">
      <h2 id="titre-apercu" className="text-base font-semibold text-marine">{textes.apercu.titre}</h2>
      {optionsUnites.length === 0 ? (
        <p className="text-base text-texte-secondaire">{textes.apercu.sansUnite}</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <ChampSelection nom="apercu-unite" libelle={textes.apercu.unite} options={optionsUnites} value={uniteId} onChange={(evenement) => setChoixUnite(evenement.target.value)} />
            <ChampSelection nom="apercu-demande" libelle={textes.apercu.demande} options={demandes} optionVide={textes.toutesDemandes} value={evenementId} onChange={(evenement) => setEvenementId(evenement.target.value)} />
          </div>
          <div aria-live="polite" className="flex flex-col gap-3 border-t border-bordure pt-4">
            <p className="text-sm text-texte-secondaire">
              {textes.apercu.circuit} : <span className="font-medium text-texte">{circuit?.nom}</span>
            </p>
            <ol className="flex flex-col gap-2">
              {etapes.map((etape, rang) => (
                <li key={rang} className="flex items-center gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-ciel text-sm font-semibold tabular-nums text-primaire" aria-hidden="true">{rang + 1}</span>
                  <span className={etape.par === "passee" ? "min-w-0 flex-1 text-base text-texte-secondaire" : "min-w-0 flex-1 break-words text-base font-medium text-texte"}>{nomDe(etape)}</span>
                  {etape.par !== "compte" && <Pastille ton="attention">{textes.apercu.remplace(etape.signataire)}</Pastille>}
                  {etape.signataire !== "compte" && etape.par === "compte" && <Pastille>{textes.signataire(etape.signataire)}</Pastille>}
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </section>
  );
}
