"use client";

import { useState } from "react";
import { enregistrerCircuit } from "@/app/(connecte)/administration/circuits/actions";
import type { ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { useFormulaireListe, valeurSaisie } from "@/components/liste/utiliser-formulaire-liste";
import { ChampSelection, type OptionSelection } from "@/components/ui/champ-selection";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { estCircuitParDefaut, type EtapeCircuit } from "@/lib/metier/circuits";
import { TEXTES_CIRCUITS as textes } from "@/lib/textes/circuits";
import type { CircuitValidation, ResponsablePossible } from "@/types";
import { EditeurEtapes, type EtapeSaisie } from "./editeur-etapes";

export type CircuitNomme = CircuitValidation & { nom: string };

const avecCle = (etape: EtapeCircuit, rang: number): EtapeSaisie => ({ ...etape, cle: `${rang}` });

/** Création (sans `element`) ou modification d'un circuit. Une création part des étapes du circuit par défaut. */
export function FormulaireCircuit({ element, etapesParDefaut, unites, demandes, comptes, onTermine, onAnnuler }: ProprietesFormulaireListe<CircuitNomme> & {
  etapesParDefaut: EtapeCircuit[];
  unites: OptionSelection[];
  demandes: OptionSelection[];
  comptes: ResponsablePossible[];
}) {
  const [etat, action, enCours] = useFormulaireListe(enregistrerCircuit, onTermine);
  const [etapes, setEtapes] = useState<EtapeSaisie[]>(() => (element?.etapes ?? etapesParDefaut).map(avecCle));
  const erreurs = etat.erreursChamps;
  const aPorteeFixe = element !== undefined && estCircuitParDefaut(element);
  // Un événement qui n'est plus proposé dans les saisies reste affiché là où il est choisi.
  const demandesProposees =
    element?.evenementId && !demandes.some(({ valeur }) => valeur === element.evenementId)
      ? [...demandes, { valeur: element.evenementId, libelle: textes.evenement(element.evenementCode ?? "", element.evenementNom ?? "") }]
      : demandes;

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      {element && <input type="hidden" name="id" value={element.id} />}
      <input type="hidden" name="etapes" value={JSON.stringify(etapes.map(({ signataire, compteId, estObligatoire }) => ({ signataire, compteId, estObligatoire })))} />
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5 sm:px-6">
        {!aPorteeFixe && (
          <div key={etat.numeroReponse} className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <ChampSelection nom="departementId" libelle={textes.unite} options={unites} optionVide={textes.toutesUnites} defaultValue={valeurSaisie(etat, "departementId", element?.departementId ?? "")} erreur={erreurs?.departementId} data-focus-initial />
            <ChampSelection nom="evenementId" libelle={textes.demande} options={demandesProposees} optionVide={textes.toutesDemandes} defaultValue={valeurSaisie(etat, "evenementId", element?.evenementId ?? "")} erreur={erreurs?.evenementId} />
          </div>
        )}
        <EditeurEtapes etapes={etapes} onChanger={setEtapes} comptes={comptes} erreur={erreurs?.etapes} />
      </div>
      <PiedFormulaire message={etat.message} enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enregistrementEnCours} libelleAnnuler={textes.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
