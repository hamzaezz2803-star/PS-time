"use client";

import { useId, useState } from "react";
import { Ban, Check } from "lucide-react";
import { NUANCIER_PLANNING } from "@/lib/constantes";
import { normaliserCouleur } from "@/lib/metier/couleurs";
import { texteLisible } from "@/lib/metier/couleurs-planning";
import { TEXTES_APPARENCE } from "@/lib/textes/apparence";
import { cn } from "@/lib/utils";

const textes = TEXTES_APPARENCE.couleursPlanning;

/** Nom lisible d'une couleur : celui du nuancier, sinon son code ; « Défaut » sans couleur. */
export const nomCouleur = (couleur: string | null): string => (couleur ? (TEXTES_APPARENCE.nomsNuancier[couleur] ?? couleur) : textes.caseVide);

const CADRE_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire";

/**
 * « Choix de la couleur » (comme Gestor) : nuancier, « Aucune » (revenir à la couleur par
 * défaut) ou autre couleur au code `#rrggbb`. La couleur choisie s'applique ensuite d'un clic
 * sur une case Fond ou Texte.
 */
export function ChoixCouleur({ couleur, onChanger }: { couleur: string | null; onChanger: (couleur: string | null) => void }) {
  const [saisie, setSaisie] = useState(couleur ?? "");
  const idCode = useId();
  const idErreur = useId();
  const estInvalide = saisie.trim() !== "" && normaliserCouleur(saisie) === null;

  const choisir = (nouvelle: string | null) => {
    setSaisie(nouvelle ?? "");
    onChanger(nouvelle);
  };
  const saisir = (valeur: string) => {
    setSaisie(valeur);
    const lue = normaliserCouleur(valeur);
    if (lue) onChanger(lue);
  };

  return (
    <section aria-labelledby={`${idCode}-titre`} className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte lg:sticky lg:top-4 lg:self-start">
      <h3 id={`${idCode}-titre`} className="text-base font-semibold text-marine">{textes.choix.titre}</h3>

      <div className="flex items-center gap-3">
        <span
          className={cn("flex size-12 shrink-0 items-center justify-center rounded-lg border border-bordure-champ", !couleur && "bg-canevas text-texte-secondaire")}
          style={couleur ? { backgroundColor: couleur } : undefined}
          aria-hidden="true"
        >
          {!couleur && <Ban className="size-5" />}
        </span>
        <span className="flex flex-col" aria-live="polite">
          <span className="text-base font-medium text-texte">{couleur ? nomCouleur(couleur) : textes.choix.aucune}</span>
          {couleur && <span className="font-mono text-sm text-texte-secondaire">{couleur}</span>}
        </span>
      </div>

      <div role="group" aria-label={textes.choix.nuancier} className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
        {NUANCIER_PLANNING.map((teinte) => {
          const estChoisie = teinte === couleur;
          return (
            <button
              key={teinte}
              type="button"
              aria-pressed={estChoisie}
              aria-label={nomCouleur(teinte)}
              title={nomCouleur(teinte)}
              onClick={() => choisir(teinte)}
              style={{ backgroundColor: teinte, color: texteLisible(teinte) }}
              className={cn("flex aspect-square min-h-11 items-center justify-center rounded-md border border-bordure-champ sm:min-h-0", CADRE_FOCUS, estChoisie && "ring-2 ring-primaire ring-offset-2 ring-offset-surface")}
            >
              {estChoisie && <Check className="size-4" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-pressed={couleur === null}
        onClick={() => choisir(null)}
        className={cn(
          "flex min-h-11 items-center gap-2 rounded-lg border px-3 text-base text-texte",
          CADRE_FOCUS,
          couleur === null ? "border-primaire bg-ciel font-semibold" : "border-bordure-champ bg-surface hover:bg-fond",
        )}
      >
        <Ban className="size-4 text-texte-secondaire" aria-hidden="true" />
        {textes.choix.aucune}
      </button>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={idCode} className="text-sm font-medium text-texte">{textes.choix.autre}</label>
        <div className="flex gap-2">
          <input
            type="color"
            value={couleur ?? "#ffffff"}
            onChange={(evenement) => choisir(evenement.target.value)}
            aria-label={textes.choix.autre}
            className={cn("h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-bordure-champ bg-surface p-1 lg:h-10", CADRE_FOCUS)}
          />
          <input
            id={idCode}
            value={saisie}
            onChange={(evenement) => saisir(evenement.target.value)}
            aria-label={textes.choix.codeCouleur}
            aria-invalid={estInvalide}
            aria-describedby={estInvalide ? idErreur : undefined}
            maxLength={7}
            spellCheck={false}
            className="h-11 w-full min-w-0 rounded-lg border border-bordure-champ bg-surface px-3 font-mono text-base text-texte focus-visible:border-primaire focus-visible:outline-2 focus-visible:outline-primaire lg:h-10"
          />
        </div>
        {estInvalide && <p id={idErreur} className="text-sm text-erreur">{textes.choix.invalide}</p>}
      </div>
    </section>
  );
}
