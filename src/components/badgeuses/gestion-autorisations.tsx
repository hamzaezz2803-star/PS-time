"use client";

import { useState } from "react";
import { modifierAutorisation } from "@/app/(connecte)/appareils/autorisations/actions";
import { PeriodeCible } from "@/components/employes/periode-cible";
import type { ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { useEnvoi } from "@/components/liste/utiliser-envoi";
import { MessageSucces } from "@/components/ui/message-succes";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";
import type { AutorisationBadgeuse } from "@/types";
import { ListeAutorisations } from "./liste-autorisations";
import { SaisieAutorisations, type ChoixAutorisation } from "./saisie-autorisations";

/** Affectation aux badgeuses (qui, badgeuses, période), puis les autorisations enregistrées, groupées par badgeuse. */
export function GestionAutorisations({ autorisations, choix }: { autorisations: AutorisationBadgeuse[]; choix: ChoixAutorisation }) {
  // Un enregistrement réussi recrée la saisie, vide.
  const [envois, setEnvois] = useState({ nombre: 0, message: "" });
  return (
    <>
      <div aria-live="polite" className="empty:hidden">
        {envois.message && <MessageSucces message={envois.message} />}
      </div>
      <SaisieAutorisations key={envois.nombre} choix={choix} onTermine={(succes) => setEnvois(({ nombre }) => ({ nombre: nombre + 1, message: succes.message }))} />
      <ListeAutorisations autorisations={autorisations} rendreFormulaire={(element, onTermine, onAnnuler) => <FormulairePeriode element={element} onTermine={onTermine} onAnnuler={onAnnuler} />} />
    </>
  );
}

/** Modification d'une autorisation : sa période seulement. */
function FormulairePeriode({ element, onTermine, onAnnuler }: ProprietesFormulaireListe<AutorisationBadgeuse>) {
  const { etat, envoyer, enCours } = useEnvoi(modifierAutorisation, onTermine, textes.echec);
  return (
    <form onSubmit={envoyer} noValidate className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="id" value={element?.id ?? ""} />
      <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        <PeriodeCible initiale={element} erreurs={etat.erreursChamps} />
      </div>
      <PiedFormulaire message={etat.message} enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enregistrementEnCours} libelleAnnuler={textes.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
