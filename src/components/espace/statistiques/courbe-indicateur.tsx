"use client";

import { useState } from "react";
import { hauteurPourcent, segmentsCourbe } from "@/lib/metier/graphiques";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { cn } from "@/lib/utils";
import { InfobulleGraphique } from "./infobulle-graphique";
import { TableauValeurs } from "./tableau-valeurs";

const g = TEXTES_PRESENCE.statistiques.graphiques;
const ETIQUETTES_AXE_MAX = 10;

type Proprietes = {
  id: string;
  titre: string;
  /** Nom de la valeur tracée (légende, infobulle, tableau). */
  nom: string;
  etiquettes: string[];
  etiquettesLongues: string[];
  /** Valeur de chaque jour, null quand elle n'a pas de sens (personne attendu) : la courbe est coupée. */
  valeurs: (number | null)[];
  /** Graduations de l'axe, de 0 au haut de l'axe. */
  graduations: number[];
  formaterAxe: (valeur: number) => string;
  formater: (valeur: number | null) => string;
  /** Moyenne de la période, tracée en pointillé. */
  moyenne: number | null;
};

/**
 * Courbe d'un indicateur par jour, faite main en SVG : moyenne en pointillé, légende, infobulle au
 * survol et au clavier, tableau des valeurs. Un jour sans valeur coupe la courbe (jamais tracé à 0).
 */
export function CourbeIndicateur({ id, titre, nom, etiquettes, etiquettesLongues, valeurs, graduations, formaterAxe, formater, moyenne }: Proprietes) {
  const [actif, setActif] = useState<number | null>(null);
  const haut = graduations[graduations.length - 1] ?? 1;
  const segments = segmentsCourbe(valeurs, haut);
  const pasEtiquette = Math.ceil(etiquettes.length / ETIQUETTES_AXE_MAX);
  const yMoyenne = moyenne === null ? null : 100 - hauteurPourcent(moyenne, haut);

  return (
    <figure className="flex min-w-0 flex-col gap-3">
      {/* Titre à gauche, légende à droite sur la même ligne (passe dessous si la place manque). */}
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span id={`${id}-titre`} className="block text-base font-semibold text-marine">{titre}</span>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-texte-secondaire" aria-label={titre}>
          <li className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-primaire" aria-hidden="true" />
            {nom}
          </li>
          {moyenne !== null && (
            <li className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-graphe-reference" aria-hidden="true" />
              {g.tauxMoyen} : {formater(moyenne)}
            </li>
          )}
        </ul>
      </figcaption>

      <div className="relative mt-3 h-56 ps-14" onPointerLeave={() => setActif(null)}>
        {graduations.map((tick) => (
          <div key={tick} className="absolute inset-x-0 flex h-0 items-center" style={{ bottom: `${hauteurPourcent(tick, haut)}%` }} aria-hidden="true">
            <span className="w-14 shrink-0 whitespace-nowrap pe-2 text-end text-sm tabular-nums text-texte-secondaire">{formaterAxe(tick)}</span>
            <span className={cn("h-px flex-1", tick === 0 ? "bg-bordure-champ" : "bg-graphe-grille")} />
          </div>
        ))}

        <div className="absolute inset-y-0 end-0 start-14">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {yMoyenne !== null && (
              <line x1="0" x2="100" y1={yMoyenne} y2={yMoyenne} className="stroke-graphe-reference" strokeWidth="1.5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
            )}
            {segments.map((segment) => (
              <polyline
                key={segment[0]?.rang}
                points={segment.map((point) => `${point.x},${point.y}`).join(" ")}
                fill="none"
                className="stroke-primaire"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {/* Points en HTML : restent ronds quelle que soit la largeur du graphique. */}
          {segments.flat().map((point) => (
            <span
              key={point.rang}
              aria-hidden="true"
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-primaire transition-transform duration-150",
                actif === point.rang ? "size-3.5" : "size-2.5",
              )}
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
            />
          ))}
          <div className="absolute inset-0 flex">
            {etiquettes.map((etiquette, rang) => (
              <div
                key={`${etiquette}-${rang}`}
                tabIndex={0}
                aria-label={`${etiquettesLongues[rang]} : ${nom} ${formater(valeurs[rang] ?? null)}`}
                onPointerEnter={() => setActif(rang)}
                onFocus={() => setActif(rang)}
                onBlur={() => setActif(null)}
                className={cn(
                  "h-full min-w-0 flex-1 rounded-md outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primaire",
                  actif === rang && "bg-canevas/50",
                )}
              />
            ))}
          </div>
        </div>
        {actif !== null && (
          <InfobulleGraphique
            rang={actif}
            nombre={etiquettes.length}
            titre={etiquettesLongues[actif] ?? ""}
            lignes={[{ cle: "valeur", nom, couleur: "bg-primaire", valeur: formater(valeurs[actif] ?? null) }]}
          />
        )}
      </div>
      <div className="flex ps-14 text-sm text-texte-secondaire" aria-hidden="true">
        {etiquettes.map((etiquette, rang) => (
          <span key={`${etiquette}-${rang}`} className="min-w-0 flex-1 truncate text-center">
            {rang % pasEtiquette === 0 || rang === etiquettes.length - 1 ? etiquette : ""}
          </span>
        ))}
      </div>

      <TableauValeurs
        titre={titre}
        libelleCategorie={g.jour}
        colonnes={[{ cle: "valeur", nom }]}
        lignes={etiquettesLongues.map((etiquette, rang) => ({ etiquette, valeurs: [formater(valeurs[rang] ?? null)] }))}
      />
    </figure>
  );
}
