"use client";

import { useState } from "react";
import { enregistrerDepartement } from "@/app/(connecte)/administration/niveaux/actions";
import { ChampParent, type OptionParent } from "@/components/arbre/champ-parent";
import { ChoixEmployeUnique } from "@/components/employes/choix-employe-unique";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { useFormulaireListe, valeurSaisie } from "@/components/liste/utiliser-formulaire-liste";
import { ChampSite } from "@/components/sites/champ-site";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { ChampSelection, type OptionSelection } from "@/components/ui/champ-selection";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { LONGUEUR_MAX_CODE_UNITE, LONGUEUR_MAX_NOM_DEPARTEMENT } from "@/lib/constantes";
import { niveauPropose } from "@/lib/metier/niveaux";
import { TEXTES_DEPARTEMENTS } from "@/lib/textes/departements";
import type { Departement, EtatFormulaireDepartement, Niveau } from "@/types";

const { formulaire: textes } = TEXTES_DEPARTEMENTS;
type Succes = NonNullable<EtatFormulaireDepartement["succes"]>;

/** Création (sans `departement`, éventuellement sous `parentId`) ou modification d'une unité. */
export function FormulaireDepartement({
  departement,
  parentId,
  departements,
  optionsParent,
  niveaux,
  employes,
  sites,
  onTermine,
  onAnnuler,
}: {
  departement?: Departement;
  parentId: string | null;
  departements: Departement[];
  optionsParent: OptionParent[];
  niveaux: Niveau[];
  employes: EmployeChoisissable[];
  sites: OptionSelection[];
  onTermine: (succes: Succes) => void;
  onAnnuler: () => void;
}) {
  const [etat, action, enCours] = useFormulaireListe(enregistrerDepartement, onTermine);
  const [responsableId, setResponsableId] = useState(employes.some(({ id }) => id === departement?.responsableId) ? (departement?.responsableId ?? null) : null);
  const erreurs = etat.erreursChamps;

  const parent = departements.find(({ id }) => id === (departement ? departement.parentId : parentId));
  // Un élément désactivé n'est proposé que s'il est déjà celui de l'unité.
  const niveauxProposes = niveaux.filter(({ id, estActif }) => estActif || id === departement?.niveauId);
  const inactives = new Set(departements.filter(({ id, estActif }) => !estActif && id !== departement?.parentId).map(({ id }) => id));
  const niveauInitial = departement?.niveauId ?? niveauPropose(niveaux.filter(({ estActif, id }) => estActif || id === parent?.niveauId), parent?.niveauId ?? null)?.id ?? "";

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      {departement && <input type="hidden" name="id" value={departement.id} />}
      <input type="hidden" name="responsableId" value={responsableId ?? ""} />
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6">
        <div key={etat.numeroReponse} className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-5 sm:grid-cols-2">
          <ChampFormulaire
            nom="nom"
            libelle={textes.nom}
            defaultValue={valeurSaisie(etat, "nom", departement?.nom ?? "")}
            maxLength={LONGUEUR_MAX_NOM_DEPARTEMENT}
            autoComplete="off"
            required
            erreur={erreurs?.nom}
            data-focus-initial
          />
          <ChampFormulaire
            nom="code"
            libelle={textes.code}
            defaultValue={valeurSaisie(etat, "code", departement?.code ?? "")}
            maxLength={LONGUEUR_MAX_CODE_UNITE}
            autoComplete="off"
            spellCheck={false}
            className="uppercase"
            required
            erreur={erreurs?.code}
          />
          <ChampParent
            libelle={textes.parent}
            aucunParent={textes.aucunParent}
            options={optionsParent.filter(({ id }) => !inactives.has(id))}
            valeurInitiale={valeurSaisie(etat, "parentId", parent?.id ?? "")}
            erreur={erreurs?.parentId}
          />
          <ChampSelection
            nom="niveauId"
            libelle={textes.niveau}
            options={niveauxProposes.map(({ id, nom }) => ({ valeur: id, libelle: nom }))}
            optionVide={textes.choisirNiveau}
            defaultValue={valeurSaisie(etat, "niveauId", niveauInitial)}
            required
            erreur={erreurs?.niveauId}
          />
          <ChampSite sites={sites} valeurInitiale={valeurSaisie(etat, "siteId", departement?.siteId ?? "")} erreur={erreurs?.siteId} />
        </div>
        <div className="flex flex-col gap-2">
          <ChoixEmployeUnique employes={employes} employeId={responsableId} onChoisir={setResponsableId} textes={textes.responsable} />
          <MessageErreur message={erreurs?.responsableId} />
        </div>
      </div>
      <PiedFormulaire message={etat.message} enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enregistrementEnCours} libelleAnnuler={textes.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
