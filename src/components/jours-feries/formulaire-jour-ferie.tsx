"use client";

import { enregistrerJourFerie } from "@/app/(connecte)/administration/jours-feries/actions";
import type { ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { useFormulaireListe, valeurSaisie } from "@/components/liste/utiliser-formulaire-liste";
import { ChampDate } from "@/components/ui/champ-date";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { LONGUEUR_MAX_NOM_FERIE } from "@/lib/constantes";
import type { JourFerie } from "@/lib/donnees/jours-feries";
import { TEXTES_JOURS_FERIES as textes } from "@/lib/textes/jours-feries";

/** Création (sans `element`) ou modification d'un jour férié : date et nom. */
export function FormulaireJourFerie({ element, onTermine, onAnnuler }: ProprietesFormulaireListe<JourFerie>) {
  const [etat, action, enCours] = useFormulaireListe(enregistrerJourFerie, onTermine);
  const erreurs = etat.erreursChamps;

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      {element && <input type="hidden" name="id" value={element.id} />}
      <div key={etat.numeroReponse} className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6">
        <ChampDate nom="jour" libelle={textes.jour} required defaultValue={valeurSaisie(etat, "jour", element?.jour ?? "")} erreur={erreurs?.jour} />
        <ChampFormulaire nom="nom" libelle={textes.nom} defaultValue={valeurSaisie(etat, "nom", element?.nom ?? "")} maxLength={LONGUEUR_MAX_NOM_FERIE} autoComplete="off" required erreur={erreurs?.nom} />
      </div>
      <PiedFormulaire message={etat.message} enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enregistrementEnCours} libelleAnnuler={textes.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
