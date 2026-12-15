"use client";

import { useState } from "react";
import { correspondARecherche } from "@/lib/metier/recherche";
import { TEXTES_LISTE } from "@/lib/textes/liste";
import { cn } from "@/lib/utils";
import { ChampRecherche } from "./champ-recherche";
import { Etiquette } from "./etiquette";

export type ElementACocher = { id: string; nom: string; detail?: string; repere?: string };

/**
 * Liste à cocher avec recherche, « tout cocher » et nombre choisi. Les éléments masqués par la
 * recherche restent dans le formulaire (champ `nomChamp`).
 */
export function ListeACocher({
  nomChamp,
  libelle,
  elements,
  selection,
  onChanger,
  classeListe = "max-h-56",
}: {
  nomChamp: string;
  libelle: string;
  elements: readonly ElementACocher[];
  selection: ReadonlySet<string>;
  onChanger: (selection: ReadonlySet<string>) => void;
  classeListe?: string;
}) {
  const [recherche, setRecherche] = useState("");
  const visibles = new Set(elements.filter((element) => correspondARecherche(`${element.repere ?? ""} ${element.nom} ${element.detail ?? ""}`, recherche)).map((element) => element.id));
  const toutEstCoche = visibles.size > 0 && [...visibles].every((id) => selection.has(id));

  const modifier = (ids: Iterable<string>, estCoche: boolean) => {
    const suivante = new Set(selection);
    for (const id of ids) {
      if (estCoche) suivante.add(id);
      else suivante.delete(id);
    }
    onChanger(suivante);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Etiquette htmlFor={`recherche-${nomChamp}`}>{libelle}</Etiquette>
        <span className="rounded-md bg-ciel px-2 py-0.5 text-sm font-medium tabular-nums text-marine" aria-live="polite">
          {TEXTES_LISTE.selectionnes(selection.size)}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <ChampRecherche id={`recherche-${nomChamp}`} libelle={`${TEXTES_LISTE.rechercher} : ${libelle}`} valeur={recherche} onChange={setRecherche} className="flex-1" />
        <button
          type="button"
          onClick={() => modifier(visibles, !toutEstCoche)}
          disabled={visibles.size === 0}
          className="min-h-11 shrink-0 rounded-md px-2 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire disabled:opacity-50 lg:min-h-9"
        >
          {toutEstCoche ? TEXTES_LISTE.toutDecocher : TEXTES_LISTE.toutCocher}
        </button>
      </div>
      <ul className={cn("divide-y divide-bordure overflow-y-auto rounded-lg border border-bordure bg-surface", classeListe)}>
        {elements.map((element) => {
          const estCoche = selection.has(element.id);
          return (
            <li key={element.id} hidden={!visibles.has(element.id)}>
              <label className={cn("relative flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 transition-colors duration-150 hover:bg-fond", estCoche && "bg-ciel/60 hover:bg-ciel")}>
                <input
                  type="checkbox"
                  name={nomChamp}
                  value={element.id}
                  checked={estCoche}
                  onChange={(evenement) => modifier([element.id], evenement.target.checked)}
                  className="size-5 shrink-0 cursor-pointer accent-primaire focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire"
                />
                {element.repere && <span className="shrink-0 rounded bg-canevas px-1.5 py-0.5 font-mono text-sm font-semibold text-marine">{element.repere}</span>}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-base font-medium text-texte">{element.nom}</span>
                  {element.detail && <span className="truncate text-sm text-texte-secondaire">{element.detail}</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {visibles.size === 0 && elements.length > 0 && <p className="text-sm text-texte-secondaire">{TEXTES_LISTE.aucunResultat(recherche.trim())}</p>}
    </div>
  );
}
