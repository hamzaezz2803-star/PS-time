"use client";

import { LoaderCircle, X } from "lucide-react";
import { CLASSES_PALETTE } from "@/components/ui/palette";
import { EFFETS_PRESENCE } from "@/lib/constantes";
import { EFFETS_LISIBLES } from "@/lib/textes/evenements";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";
import type { EvenementPlanningBarre } from "@/types";

const textes = TEXTES_PLANNING.affectation;

/** Couleur du code : celle choisie dans Apparence, sinon selon l'effet (comme les cases du planning). */
const couleurDe = (evenement: EvenementPlanningBarre) => CLASSES_PALETTE[evenement.couleur ?? (EFFETS_PRESENCE.includes(evenement.effet) ? "turquoise" : "orange")].pastille;

type Proprietes = {
  evenements: EvenementPlanningBarre[];
  choisi: EvenementPlanningBarre | null;
  onChoisir: (evenement: EvenementPlanningBarre | null) => void;
  enCours: boolean;
};

/**
 * Barre des événements du Planning (super administrateur) : chacun se glisse sur une journée,
 * ou se choisit d'un clic avant de toucher la journée (clavier, téléphone).
 */
export function BarreEvenements({ evenements, choisi, onChoisir, enCours }: Proprietes) {
  if (evenements.length === 0) return null;
  return (
    <section aria-labelledby="barre-evenements-titre" className="flex flex-col gap-2 rounded-xl border border-bordure bg-surface p-3 shadow-carte">
      <h2 id="barre-evenements-titre" className="flex items-center gap-2 text-sm font-semibold text-marine">
        {textes.barre}
        {enCours && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-label={textes.enCours} />}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {evenements.map((evenement) => {
          const estChoisi = choisi?.id === evenement.id;
          return (
            <li key={evenement.id}>
              <button
                type="button"
                draggable
                aria-pressed={estChoisi}
                onClick={() => onChoisir(estChoisi ? null : evenement)}
                onDragStart={(glisse) => {
                  glisse.dataTransfer.effectAllowed = "copy";
                  glisse.dataTransfer.setData("text/plain", evenement.code);
                  // Différé : changer la page pendant « dragstart » interrompt le glisser dans Chrome.
                  setTimeout(() => onChoisir(evenement), 0);
                }}
                onDragEnd={() => onChoisir(null)}
                className={cn(
                  "flex min-h-11 cursor-grab items-center gap-2 rounded-lg border px-2.5 py-1.5 text-start active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire",
                  estChoisi ? "border-primaire bg-ciel ring-2 ring-primaire" : "border-bordure bg-surface hover:bg-fond",
                )}
              >
                <span className={cn("rounded px-1.5 py-0.5 font-mono text-sm font-bold ring-1", couleurDe(evenement))}>{evenement.code}</span>
                <span className="flex flex-col leading-tight">
                  <span className="text-sm font-medium text-texte">{evenement.nom}</span>
                  <span className="text-xs text-texte-secondaire">{EFFETS_LISIBLES[evenement.effet]}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {choisi && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-texte" role="status">
          {textes.choisi(`${choisi.code} : ${choisi.nom}`)}
          <button type="button" onClick={() => onChoisir(null)} className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 font-medium text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire">
            <X className="size-4" aria-hidden="true" />
            {textes.annulerChoix}
          </button>
        </p>
      )}
    </section>
  );
}
