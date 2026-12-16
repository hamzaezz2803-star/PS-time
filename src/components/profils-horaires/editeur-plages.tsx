"use client";

import { useState } from "react";
import { Moon, Plus, Sun, Trash2 } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { ChoixCartes, type OptionCarte } from "@/components/ui/choix-cartes";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PLAGES_PAR_PROFIL_MAX } from "@/lib/constantes";
import { formaterDuree, minutesVersHeure, MINUTES_PAR_JOUR } from "@/lib/metier/programme";
import { BORNES_FENETRE, fenetreDesPlages, PLAGES_JOURNEE_TYPE, PLAGES_NUIT_TYPE, plagesDansFenetre, TYPES_PLAGE, theoriqueMinutes, type Fenetre, type Plage, type TypePlage } from "@/lib/metier/profil-horaire";
import { TEXTES_PROFILS } from "@/lib/textes/profils-horaires";
import { heureDePlage } from "@/lib/validation/profil-horaire";
import { cn } from "@/lib/utils";
import { BarreJournee, COULEURS_PLAGE, LegendePlages } from "./barre-journee";
import { RemplissageRapide } from "./remplissage-rapide";

const { champs, typesPlage, fenetres } = TEXTES_PROFILS;
const CHAMP =
  "h-11 rounded-lg border border-bordure-champ bg-surface px-3 text-base text-texte focus-visible:border-primaire focus-visible:outline-2 focus-visible:outline-primaire lg:h-10";
const OPTIONS_FENETRE: OptionCarte<Fenetre>[] = [
  { valeur: "jour", libelle: fenetres.jour, Icone: Sun },
  { valeur: "nuit", libelle: fenetres.nuit, Icone: Moon },
];

/** Une ligne saisie : fin de la plage à l'horloge (HH:MM), type et heure validée (extrémité) ; le début est la fin précédente. */
export type LignePlage = { fin: string; type: TypePlage; validee: string };
export type SaisiePlages = { fenetre: Fenetre; lignes: LignePlage[] };

/** Minute à l'horloge : de midi à midi, une heure du lendemain s'écrit sans les 24 h. */
const aLHorloge = (minute: number, fenetre: Fenetre) => minutesVersHeure(fenetre === "nuit" && minute >= MINUTES_PAR_JOUR ? minute - MINUTES_PAR_JOUR : minute);

const versLignes = (plages: readonly Plage[], fenetre: Fenetre): LignePlage[] =>
  plagesDansFenetre(plages, fenetre).map(({ fin, type, heureValidee }) => ({ fin: aLHorloge(fin, fenetre), type, validee: heureValidee == null ? "" : aLHorloge(heureValidee, fenetre) }));

export function versSaisie(plages: readonly Plage[]): SaisiePlages {
  const fenetre = fenetreDesPlages(plages);
  return { fenetre, lignes: versLignes(plages, fenetre) };
}

/** Minute envoyée au serveur : de 12 h à 12 h, une heure jusqu'à midi est celle du lendemain. */
function minuteSaisie(texte: string, fenetre: Fenetre): number | null {
  const minute = heureDePlage(texte);
  return minute !== null && fenetre === "nuit" && minute <= BORNES_FENETRE.nuit.debut ? minute + MINUTES_PAR_JOUR : minute;
}

/** Heure envoyée (« 30:00 ») telle qu'elle se saisit de midi à midi (« 06:00 »). */
export function heureALHorloge(texte: string, fenetre: Fenetre): string {
  const minute = heureDePlage(texte);
  return minute !== null && fenetre === "nuit" && minute >= MINUTES_PAR_JOUR ? minutesVersHeure(minute - MINUTES_PAR_JOUR) : texte;
}

/** Plages lisibles pour l'aperçu (les lignes encore mal saisies sont ignorées). */
function versPlages(lignes: readonly LignePlage[], fenetre: Fenetre): Plage[] {
  const plages: Plage[] = [];
  let debut = BORNES_FENETRE[fenetre].debut;
  for (const ligne of lignes) {
    const fin = minuteSaisie(ligne.fin, fenetre);
    if (fin === null || fin <= debut) break;
    plages.push({ debut, fin, type: ligne.type });
    debut = fin;
  }
  return plages;
}

/** Heure à l'horloge d'une borne (« 06:00 », suivie de « +1 » le lendemain). */
const heureBorne = (minute: number) => (minute > MINUTES_PAR_JOUR ? `${minutesVersHeure(minute - MINUTES_PAR_JOUR)} ${champs.lendemain}` : minutesVersHeure(minute));

/**
 * Journée de 24 h (00:00 à 24:00, ou 12:00 à 12:00 pour la nuit) découpée en plages : remplissage
 * rapide, aperçu en direct, puis une ligne par plage (fin et type) et le temps théorique.
 */
export function EditeurPlages({ initiales, erreur }: { initiales: SaisiePlages; erreur?: string }) {
  const [{ fenetre, lignes }, setSaisie] = useState(initiales);
  const plages = versPlages(lignes, fenetre);
  const debuts = [BORNES_FENETRE[fenetre].debut, ...plages.map((plage) => plage.fin)];

  const changerLignes = (modifier: (actuelles: LignePlage[]) => LignePlage[]) => setSaisie((actuelle) => ({ ...actuelle, lignes: modifier(actuelle.lignes) }));
  const changer = (rang: number, modification: Partial<LignePlage>) => changerLignes((actuelles) => actuelles.map((ligne, i) => (i === rang ? { ...ligne, ...modification } : ligne)));
  const ajouter = () => changerLignes((actuelles) => [...actuelles, { fin: fenetre === "nuit" ? "12:00" : "24:00", type: "interdite", validee: "" }]);

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-base font-semibold text-marine">{champs.plages}</legend>
      <ChoixCartes nom="fenetre" legende={fenetres.legende} options={OPTIONS_FENETRE} valeur={fenetre} onChanger={(choix) => choix !== fenetre && setSaisie(versSaisie(choix === "nuit" ? PLAGES_NUIT_TYPE : PLAGES_JOURNEE_TYPE))} />
      <RemplissageRapide onRemplir={(nouvelles) => setSaisie(versSaisie(nouvelles))} />

      <div className="rounded-xl border border-bordure bg-fond p-4">
        <BarreJournee plages={plages} fenetre={fenetre} avecReperes />
        <p className="mt-3 flex items-baseline justify-between gap-3 text-sm">
          <span className="text-texte-secondaire">{champs.theorique}</span>
          <span className="text-lg font-semibold tabular-nums text-marine">{formaterDuree(theoriqueMinutes(plages))}</span>
        </p>
      </div>

      {/* De 12 h à 12 h : la matinée d'avant le service n'est pas attendue. */}
      {fenetre === "nuit" && (
        <>
          <input type="hidden" name="plageFin" value={minutesVersHeure(BORNES_FENETRE.nuit.debut)} />
          <input type="hidden" name="plageType" value="neutralisee" />
          <input type="hidden" name="plageValidee" value="" />
        </>
      )}
      <ol className="flex flex-col gap-2">
        {lignes.map((ligne, rang) => {
          const minute = minuteSaisie(ligne.fin, fenetre);
          const minuteValidee = minuteSaisie(ligne.validee, fenetre);
          const estExtremite = ligne.type === "extremite";
          return (
            <li key={rang} className="flex flex-wrap items-center gap-2 rounded-lg border border-bordure bg-surface p-2 sm:flex-nowrap">
              <span className={cn("h-9 w-1.5 shrink-0 rounded-full", COULEURS_PLAGE[ligne.type])} aria-hidden="true" />
              <span className="w-24 shrink-0 text-base tabular-nums text-texte-secondaire">{heureBorne(debuts[rang] ?? debuts[0])}</span>
              <span className="text-texte-secondaire" aria-hidden="true">→</span>
              <input type="hidden" name="plageFin" value={minute === null ? ligne.fin : minutesVersHeure(minute)} />
              <input
                aria-label={`${champs.fin} ${rang + 1}`}
                value={ligne.fin}
                onChange={(evenement) => changer(rang, { fin: evenement.target.value })}
                inputMode="numeric"
                maxLength={5}
                className={cn(CHAMP, "w-24 tabular-nums")}
              />
              <span className="w-6 text-sm text-texte-secondaire">{minute !== null && minute > MINUTES_PAR_JOUR && champs.lendemain}</span>
              <select name="plageType" aria-label={`${champs.typePlage} ${rang + 1}`} value={ligne.type} onChange={(evenement) => changer(rang, { type: evenement.target.value as TypePlage })} className={cn(CHAMP, "min-w-0 flex-1")}>
                {TYPES_PLAGE.map((type) => (
                  <option key={type} value={type}>{typesPlage[type].libelle}</option>
                ))}
              </select>
              <input type="hidden" name="plageValidee" value={!estExtremite ? "" : minuteValidee === null ? ligne.validee : minutesVersHeure(minuteValidee)} />
              {estExtremite && (
                <label className="flex items-center gap-2 text-sm text-texte-secondaire">
                  <span className="whitespace-nowrap">{champs.heureValidee}</span>
                  <input
                    aria-label={champs.heureValideeLigne(rang + 1)}
                    value={ligne.validee}
                    onChange={(evenement) => changer(rang, { validee: evenement.target.value })}
                    inputMode="numeric"
                    maxLength={5}
                    className={cn(CHAMP, "w-24 tabular-nums")}
                  />
                </label>
              )}
              <BoutonIcone libelle={champs.retirerPlage(rang + 1)} Icone={Trash2} onClick={() => changerLignes((actuelles) => actuelles.filter((_, i) => i !== rang))} estDanger />
            </li>
          );
        })}
      </ol>
      {lignes.length < PLAGES_PAR_PROFIL_MAX - 1 && (
        <Bouton variante="contour" onClick={ajouter} className="w-fit">
          <Plus className="size-4" aria-hidden="true" />
          {champs.ajouterPlage}
        </Bouton>
      )}
      <MessageErreur message={erreur} />

      <details className="rounded-lg border border-bordure p-3">
        <summary className="cursor-pointer text-sm font-medium text-marine">{champs.legende}</summary>
        <div className="mt-3"><LegendePlages /></div>
      </details>
    </fieldset>
  );
}
