"use client";

import { JOURS_ISO } from "@/lib/metier/horaire-dynamique";
import { TEXTES_HORAIRE_DYNAMIQUE as textes } from "@/lib/textes/horaire-dynamique";
import { cn } from "@/lib/utils";

export const JOURS_OUVRES = [1, 2, 3, 4, 5];
const CLASSE_RACCOURCI = "min-h-11 rounded-md px-2 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9";

/** Jours de la semaine à cocher (L M M J V S D, champ `nom`, « jours » par défaut), avec « Lun. à ven. » et « Tous ». */
export function ChoixJours({
  legende,
  jours,
  onChanger,
  nom = "jours",
}: {
  legende: string;
  jours: readonly number[];
  onChanger: (jours: number[]) => void;
  nom?: string;
}) {
  const basculer = (jour: number) => onChanger(jours.includes(jour) ? jours.filter((autre) => autre !== jour) : [...jours, jour]);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-texte">{legende}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {JOURS_ISO.map((jour) => {
          const estCoche = jours.includes(jour);
          return (
            <label
              key={jour}
              title={textes.joursLongs[jour - 1]}
              className={cn(
                "relative flex size-11 cursor-pointer items-center justify-center rounded-lg border text-base font-semibold transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primaire lg:size-10",
                estCoche ? "border-primaire bg-primaire text-sur-couleur" : "border-bordure-champ bg-surface text-texte-secondaire hover:bg-fond",
              )}
            >
              <input type="checkbox" name={nom} value={jour} checked={estCoche} onChange={() => basculer(jour)} className="sr-only" aria-label={textes.joursLongs[jour - 1]} />
              <span aria-hidden="true">{textes.joursCourts[jour - 1]}</span>
            </label>
          );
        })}
        <button type="button" onClick={() => onChanger(JOURS_OUVRES)} className={CLASSE_RACCOURCI}>
          {textes.joursOuvres}
        </button>
        <button type="button" onClick={() => onChanger([...JOURS_ISO])} className={CLASSE_RACCOURCI}>
          {textes.tousLesJours}
        </button>
      </div>
    </fieldset>
  );
}
