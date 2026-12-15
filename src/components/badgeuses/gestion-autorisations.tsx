"use client";

import { useState } from "react";
import { ScanLine } from "lucide-react";
import { modifierAutorisation, supprimerAutorisation } from "@/app/(connecte)/appareils/autorisations/actions";
import { COLONNE_CIBLE, COLONNE_PERIODE } from "@/components/employes/colonnes-cible";
import { PeriodeCible } from "@/components/employes/periode-cible";
import { GestionListe, type ColonneListe, type ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { useEnvoi } from "@/components/liste/utiliser-envoi";
import { MessageSucces } from "@/components/ui/message-succes";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { REGLES_CIBLEES_PAR_PAGE } from "@/lib/constantes";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";
import type { AutorisationBadgeuse } from "@/types";
import { SaisieAutorisations, type ChoixAutorisation } from "./saisie-autorisations";

const COLONNES: ColonneListe<AutorisationBadgeuse>[] = [{ titre: textes.colonnes.badgeuse, rendu: (autorisation) => autorisation.badgeuse }, COLONNE_CIBLE, COLONNE_PERIODE];

/** Affectation des employés aux badgeuses (deux listes côte à côte), puis les autorisations déjà enregistrées. */
export function GestionAutorisations({ autorisations, choix }: { autorisations: AutorisationBadgeuse[]; choix: ChoixAutorisation }) {
  // Un enregistrement réussi recrée la saisie, vide.
  const [envois, setEnvois] = useState({ nombre: 0, message: "" });
  return (
    <>
      <div aria-live="polite" className="empty:hidden">
        {envois.message && <MessageSucces message={envois.message} />}
      </div>
      <SaisieAutorisations key={envois.nombre} choix={choix} onTermine={(succes) => setEnvois(({ nombre }) => ({ nombre: nombre + 1, message: succes.message }))} />
      <GestionListe
        elements={autorisations}
        colonnes={COLONNES}
        textes={textes}
        icone={ScanLine}
        rendreFormulaire={(proprietes) => <FormulairePeriode {...proprietes} />}
        actionSupprimer={supprimerAutorisation}
        parPage={REGLES_CIBLEES_PAR_PAGE}
        sansCreation
      />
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
