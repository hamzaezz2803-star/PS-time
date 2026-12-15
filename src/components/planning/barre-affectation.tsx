"use client";

import { LoaderCircle, X } from "lucide-react";
import { classesTeinte, styleTeinte } from "@/components/ui/teinte";
import type { TeinteCase } from "@/lib/metier/couleurs-planning";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";

const textes = TEXTES_PLANNING.affectation;

/** Élément qui se pose sur une journée : événement ou profil horaire. `detail` : effet ou type. */
export type ElementBarre = { id: string; code: string; nom: string; detail: string; teinte: TeinteCase };

type Proprietes = {
  titre: string;
  elements: ElementBarre[];
  choisi: ElementBarre | null;
  onChoisir: (element: ElementBarre | null) => void;
  enCours: boolean;
};

/**
 * Ligne de la carte du Planning (super administrateur) : événements ou profils horaires, sur une
 * ligne chacun pour limiter le défilement ; l'effet ou le type est dans l'info-bulle. Chacun se glisse sur une
 * journée, ou se choisit d'un clic avant de toucher la journée (clavier, téléphone).
 */
export function BarreAffectation({ titre, elements, choisi, onChoisir, enCours }: Proprietes) {
  if (elements.length === 0) return null;
  return (
    <section aria-label={titre} className="flex flex-col gap-1.5 py-2.5 lg:flex-row lg:gap-3">
      <h2 className="flex shrink-0 items-center gap-2 text-sm font-semibold text-marine lg:min-h-8 lg:w-44 lg:self-start">
        {titre}
        {enCours && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-label={textes.enCours} />}
      </h2>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <ul className="flex gap-1.5 max-sm:overflow-x-auto max-sm:p-1 sm:flex-wrap">
          {elements.map((element) => {
            const estChoisi = choisi?.id === element.id;
            return (
              <li key={element.id} className="max-sm:shrink-0">
                <button
                  type="button"
                  draggable
                  title={`${element.nom} · ${element.detail}`}
                  aria-pressed={estChoisi}
                  onClick={() => onChoisir(estChoisi ? null : element)}
                  onDragStart={(glisse) => {
                    glisse.dataTransfer.effectAllowed = "copy";
                    glisse.dataTransfer.setData("text/plain", element.code);
                    // Différé : changer la page pendant « dragstart » interrompt le glisser dans Chrome.
                    setTimeout(() => onChoisir(element), 0);
                  }}
                  onDragEnd={() => onChoisir(null)}
                  className={cn(
                    "flex min-h-11 cursor-grab items-center gap-1.5 rounded-md border px-1.5 text-start lg:min-h-8 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire",
                    estChoisi ? "border-primaire bg-ciel ring-2 ring-primaire" : "border-bordure bg-surface hover:bg-fond",
                  )}
                >
                  <span className={cn("rounded px-1.5 py-0.5 font-mono text-sm font-bold ring-1 ring-bordure", classesTeinte(element.teinte))} style={styleTeinte(element.teinte)}>{element.code}</span>
                  <span className="text-sm font-medium text-texte">
                    {element.nom}
                    <span className="sr-only">{`, ${element.detail}`}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {choisi && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-texte" role="status">
            {textes.choisi(`${choisi.code} : ${choisi.nom}`)}
            <button type="button" onClick={() => onChoisir(null)} className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 lg:min-h-8 font-medium text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire">
              <X className="size-4" aria-hidden="true" />
              {textes.annulerChoix}
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
