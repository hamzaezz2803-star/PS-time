"use client";

import { useState } from "react";
import { Check, Coffee, LoaderCircle, LogIn, LogOut, type LucideIcon } from "lucide-react";
import { saisirJourneePointages } from "@/app/(connecte)/exceptions/pointages-manuels/actions";
import { useFormulaireListe } from "@/components/liste/utiliser-formulaire-liste";
import { Bouton } from "@/components/ui/bouton";
import { ChampSaisie } from "@/components/ui/champ-saisie";
import { Etiquette } from "@/components/ui/etiquette";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { LONGUEUR_MAX_REMARQUE_POINTAGE } from "@/lib/constantes";
import { jourSuivant } from "@/lib/metier/dates";
import { MINUTES_PAR_JOUR } from "@/lib/metier/programme";
import { controlerJournee, ETATS_CASES_JOURNEE, minuteDeService, type PointageSequence } from "@/lib/metier/sequence-pointages";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { TEXTES_EXCEPTIONS } from "@/lib/textes/exceptions";

const textes = TEXTES_DETAIL_JOUR.pointages.saisie;
const { erreurs } = TEXTES_EXCEPTIONS.pointages;
const ICONES_CASES: LucideIcon[] = [LogIn, Coffee, Coffee, LogOut];
const CASES_VIDES = ETATS_CASES_JOURNEE.map(() => "");

/** « 13:05 » en minutes, ou null tant que l'heure n'est pas complète. */
function minutesDe(heure: string): number | null {
  const correspondance = /^(\d{2}):(\d{2})$/.exec(heure);
  return correspondance ? Number(correspondance[1]) * 60 + Number(correspondance[2]) : null;
}

/** Une case : icône et libellé, heure, « +1 » si elle tombe le lendemain, erreur dessous. */
function CaseHeure({ index, heure, estLendemain, erreur, onChange }: { index: number; heure: string; estLendemain: boolean; erreur?: string; onChange: (heure: string) => void }) {
  const Icone = ICONES_CASES[index];
  const id = `saisie-heure-${index}`;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Etiquette htmlFor={id} className="flex items-center gap-1.5 text-texte-secondaire">
        <Icone className="size-4 shrink-0 text-primaire" aria-hidden="true" />
        <span className="truncate">{textes.cases[index]}</span>
        {estLendemain && <span className="ms-auto rounded bg-ciel px-1.5 text-sm font-semibold text-primaire">{textes.lendemain}<span className="sr-only">{` (${textes.lendemainAide})`}</span></span>}
      </Etiquette>
      <ChampSaisie
        id={id}
        name={`heure-${index}`}
        type="time"
        value={heure}
        onChange={(champ) => onChange(champ.target.value)}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? `erreur-${id}` : undefined}
        className="tabular-nums"
      />
      <MessageErreur id={`erreur-${id}`} message={erreur} />
    </div>
  );
}

/**
 * Saisie d'une journée en une fois : Entrée, Sortie (pause), Retour (pause), Sortie. Les cases vides
 * sont ignorées : on peut compléter seulement ce qui manque. Ordre des heures et séquence avec les
 * pointages déjà là contrôlés en direct, puis par le serveur (tout ou rien). `sequence` : minutes de
 * service de la journée ; `seuilLendemain` : service de nuit, heure en dessous de laquelle on est le lendemain.
 */
export function SaisieJournee({ employeId, date, sequence, seuilLendemain }: { employeId: string; date: string; sequence: PointageSequence[]; seuilLendemain: number | null }) {
  const [heures, setHeures] = useState<string[]>(CASES_VIDES);
  const [remarque, setRemarque] = useState("");
  const [message, setMessage] = useState<string>();
  const [etat, action, enCours] = useFormulaireListe(saisirJourneePointages, (succes) => {
    setMessage(succes.message);
    setHeures(CASES_VIDES);
    setRemarque("");
  });

  const instants = heures.map((heure) => {
    const minutes = minutesDe(heure);
    return minutes === null ? null : minuteDeService(minutes, seuilLendemain);
  });
  const remplies = ETATS_CASES_JOURNEE.flatMap((etatCase, index) => (instants[index] === null ? [] : [{ index, instant: instants[index] as number, etat: etatCase }]));
  const refus = controlerJournee(sequence, remplies);
  const erreurCase = (index: number) => (refus && remplies[refus.index].index === index ? erreurs.sequence[refus.raison] : etat.erreursChamps?.[`heure-${index}`]);
  const changerHeure = (index: number, heure: string) => {
    setMessage(undefined);
    setHeures((actuelles) => actuelles.map((ancienne, position) => (position === index ? heure : ancienne)));
  };

  return (
    <form action={action} onSubmit={() => setMessage(undefined)} noValidate aria-label={textes.titre} className="flex flex-col gap-3 rounded-lg border border-bordure bg-fond p-3">
      <input type="hidden" name="employes" value={employeId} />
      {instants.map((instant, index) => (
        <input key={index} type="hidden" name={`jour-${index}`} value={instant !== null && instant >= MINUTES_PAR_JOUR ? jourSuivant(date) : date} />
      ))}
      <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-4 xl:grid-cols-[repeat(4,minmax(7.5rem,9rem))_minmax(0,1fr)_auto]">
        {heures.map((heure, index) => (
          <CaseHeure key={index} index={index} heure={heure} estLendemain={(instants[index] ?? 0) >= MINUTES_PAR_JOUR} erreur={erreurCase(index)} onChange={(valeur) => changerHeure(index, valeur)} />
        ))}
        <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-3 xl:col-span-1">
          <Etiquette htmlFor="saisie-remarque" className="text-texte-secondaire">{textes.remarque}</Etiquette>
          <ChampSaisie id="saisie-remarque" name="remarque" value={remarque} onChange={(champ) => setRemarque(champ.target.value)} maxLength={LONGUEUR_MAX_REMARQUE_POINTAGE} autoComplete="off" />
          <MessageErreur message={etat.erreursChamps?.remarque} />
        </div>
        <Bouton type="submit" disabled={enCours || remplies.length === 0 || refus !== null} className="col-span-2 sm:col-span-1 sm:mt-7">
          {enCours ? <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Check className="size-5" aria-hidden="true" />}
          {enCours ? textes.enCours : textes.enregistrer(remplies.length)}
        </Bouton>
      </div>
      <MessageErreur message={etat.message ?? etat.erreursChamps?.employeIds ?? etat.erreursChamps?.journee} />
      <MessageSucces message={message} />
    </form>
  );
}
