"use client";

import { useState } from "react";
import { LoaderCircle, Plus } from "lucide-react";
import { creerPointagesManuels } from "@/app/(connecte)/exceptions/pointages-manuels/actions";
import { useFormulaireListe } from "@/components/liste/utiliser-formulaire-liste";
import { Bouton } from "@/components/ui/bouton";
import { CaseACocher } from "@/components/ui/case-a-cocher";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { LONGUEUR_MAX_REMARQUE_POINTAGE } from "@/lib/constantes";
import { jourSuivant } from "@/lib/metier/dates";
import { MINUTES_PAR_JOUR } from "@/lib/metier/programme";
import { etatAutomatique, incoherence, type PointageSequence } from "@/lib/metier/sequence-pointages";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { TEXTES_EXCEPTIONS } from "@/lib/textes/exceptions";
import { ETAT_AUTOMATIQUE } from "@/lib/validation/pointage";

const textes = TEXTES_DETAIL_JOUR.pointages;
const { etats, erreurs } = TEXTES_EXCEPTIONS.pointages;

/** « 13:05 » en minutes, ou null tant que l'heure n'est pas complète. */
function minutesDe(heure: string): number | null {
  const correspondance = /^(\d{2}):(\d{2})$/.exec(heure);
  return correspondance ? Number(correspondance[1]) * 60 + Number(correspondance[2]) : null;
}

/**
 * Ajout d'un pointage sans choisir son état : Entrée ou Sortie d'après le pointage précédent de la
 * journée (affiché sur le bouton), deux entrées ou deux sorties de suite signalées avant l'envoi.
 * Le serveur redécide l'état et refait le contrôle. `sequence` : minutes de service de la journée.
 */
export function AjoutRapidePointage({ employeId, date, sequence, estNuit }: { employeId: string; date: string; sequence: PointageSequence[]; estNuit: boolean }) {
  const [message, setMessage] = useState<string>();
  const [heure, setHeure] = useState("");
  const [lendemain, setLendemain] = useState(false);
  // Enregistré : le couple apparaît au-dessus (page actualisée par l'action), le champ repart vide pour le suivant.
  const [etat, action, enCours] = useFormulaireListe(creerPointagesManuels, (succes) => {
    setMessage(succes.message);
    setHeure("");
  });
  const minutes = minutesDe(heure);
  const instant = minutes === null ? null : minutes + (estNuit && lendemain ? MINUTES_PAR_JOUR : 0);
  const etatPrevu = instant === null ? null : etatAutomatique(sequence, instant);
  const refus = instant === null || etatPrevu === null ? null : incoherence(sequence, { instant, etat: etatPrevu });
  const erreurHeure = (refus ? erreurs.sequence[refus] : undefined) ?? etat.erreursChamps?.heure ?? etat.erreursChamps?.jour;

  return (
    <form
      action={action}
      onSubmit={() => setMessage(undefined)}
      noValidate
      className="flex flex-col gap-3 rounded-lg border border-dashed border-bordure-champ p-3 sm:p-4"
      aria-label={textes.ajoutTitre}
    >
      <input type="hidden" name="employes" value={employeId} />
      <input type="hidden" name="jour" value={estNuit && lendemain ? jourSuivant(date) : date} />
      <input type="hidden" name="etat" value={ETAT_AUTOMATIQUE} />
      <div key={etat.numeroReponse} className="grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)] lg:grid-cols-[9rem_minmax(0,1fr)_auto] lg:items-start">
        <ChampFormulaire nom="heure-rapide" nomEnvoi="heure" libelle={textes.heure} type="time" required value={heure} onChange={(champ) => setHeure(champ.target.value)} erreur={erreurHeure} className="tabular-nums" />
        <ChampFormulaire nom="remarque-rapide" nomEnvoi="remarque" libelle={textes.remarque} maxLength={LONGUEUR_MAX_REMARQUE_POINTAGE} autoComplete="off" erreur={etat.erreursChamps?.remarque} />
        <Bouton type="submit" disabled={enCours || etatPrevu === null || refus !== null} className="sm:col-span-2 lg:col-span-1 lg:mt-7">
          {enCours ? <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
          {enCours ? textes.enregistrementEnCours : textes.ajouterEtat(etatPrevu ? etats[etatPrevu] : `${etats.entree} / ${etats.sortie}`)}
        </Bouton>
      </div>
      {estNuit && <CaseACocher nom="lendemain-rapide" libelle={textes.lendemain} checked={lendemain} onChange={(champ) => setLendemain(champ.target.checked)} />}
      <MessageErreur message={etat.message ?? etat.erreursChamps?.employeIds} />
      <MessageSucces message={message} />
    </form>
  );
}
