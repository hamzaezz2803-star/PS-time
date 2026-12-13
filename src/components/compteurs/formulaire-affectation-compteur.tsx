"use client";

import { useState } from "react";
import { enregistrerAffectationCompteur } from "@/app/(connecte)/presence/compteurs/affectations-actions";
import { ChoixCibleEmployes, type GroupeChoisissable } from "@/components/employes/choix-cible-employes";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { PeriodeCible } from "@/components/employes/periode-cible";
import { ChoixJours } from "@/components/horaire-dynamique/choix-jours";
import type { ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { useEnvoi } from "@/components/liste/utiliser-envoi";
import { ListeACocher } from "@/components/ui/liste-a-cocher";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import type { ElementArbre } from "@/lib/metier/arbre";
import { nomCourt } from "@/lib/metier/compteurs/format";
import { JOURS_ISO } from "@/lib/metier/horaire-dynamique";
import { TEXTES_AFFECTATIONS_COMPTEURS as textes } from "@/lib/textes/affectations-compteurs";
import { TEXTES_CIBLES } from "@/lib/textes/cibles";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import type { AffectationCompteur, Compteur } from "@/types";

export type ChoixAffectation = { compteurs: Compteur[]; employes: EmployeChoisissable[]; groupes: GroupeChoisissable[]; departements: ElementArbre[] };

/** Création : des compteurs pour des employés, un groupe ou un département. Modification : jours et période seulement. */
export function FormulaireAffectationCompteur({ element, onTermine, onAnnuler, choix }: ProprietesFormulaireListe<AffectationCompteur> & { choix: ChoixAffectation }) {
  const { etat, envoyer, enCours } = useEnvoi(enregistrerAffectationCompteur, onTermine, TEXTES_COMPTEURS.echec);
  const [coches, setCoches] = useState<ReadonlySet<string>>(new Set());
  const [jours, setJours] = useState<number[]>(element?.jours ?? [...JOURS_ISO]);
  const erreurs = etat.erreursChamps;

  return (
    <form onSubmit={envoyer} noValidate className="flex min-h-0 flex-1 flex-col">
      {element && <input type="hidden" name="id" value={element.id} />}
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5 sm:px-6">
        {!element && (
          <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
            <div className="flex min-w-0 flex-col gap-2">
              <ListeACocher
                nomChamp="compteurs"
                libelle={textes.compteurs}
                elements={choix.compteurs.map((compteur) => ({ id: compteur.id, nom: compteur.nom, repere: nomCourt(compteur.nomCourt, "V") }))}
                selection={coches}
                onChanger={setCoches}
                classeListe="max-h-56 lg:max-h-96"
              />
              <MessageErreur message={erreurs?.compteurs} />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <ChoixCibleEmployes employes={choix.employes} groupes={choix.groupes} departements={choix.departements} nomChamp="cible" selectionInitiale={[]} textes={TEXTES_CIBLES} />
              <MessageErreur message={erreurs?.cible} />
            </div>
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <ChoixJours legende={textes.joursApplication} jours={jours} onChanger={setJours} />
            <MessageErreur message={erreurs?.jours} />
          </div>
          <PeriodeCible initiale={element} erreurs={erreurs} />
        </div>
      </div>
      <PiedFormulaire message={etat.message} enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enregistrementEnCours} libelleAnnuler={textes.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
