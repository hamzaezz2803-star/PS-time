"use client";

import { TriangleAlert } from "lucide-react";
import { classesTeinte, styleTeinte } from "@/components/ui/teinte";
import { contraste } from "@/lib/metier/couleurs";
import { estLisible, resoudreCouleur, SANS_COULEUR, type CouleurSaisie, type TeinteFixe } from "@/lib/metier/couleurs-planning";
import { TEXTES_APPARENCE } from "@/lib/textes/apparence";
import { cn } from "@/lib/utils";
import { nomCouleur } from "./choix-couleur";

const textes = TEXTES_APPARENCE.couleursPlanning;

/** Une ligne : un code (ou une catégorie), sa couleur d'origine et la catégorie dont il prend la couleur par défaut. */
export type LigneCouleur = { cle: string; code: string; nom: string; detail: string; teinteOrigine: TeinteFixe; cleDefaut: string | null };

export type Couleurs = Readonly<Record<string, CouleurSaisie>>;

const GRILLE = "grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_4rem_4rem_5rem]";

/** Rapport de contraste écrit à la française (« 3,2 »). */
const ratioLisible = (ratio: number) => (Math.floor(ratio * 10) / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** Case Fond ou Texte : montre la couleur actuelle ; un clic y applique la couleur choisie. */
function CaseCouleur({ partie, code, valeur, onAppliquer }: { partie: "fond" | "texte"; code: string; valeur: string | null; onAppliquer: () => void }) {
  return (
    <button
      type="button"
      onClick={onAppliquer}
      aria-label={textes.appliquerSur(partie, code, nomCouleur(valeur))}
      title={nomCouleur(valeur)}
      style={valeur ? { backgroundColor: valeur } : undefined}
      className={cn(
        "flex h-11 w-16 items-center justify-center rounded-md border border-bordure-champ text-xs hover:border-primaire focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire sm:h-9",
        !valeur && "border-dashed bg-canevas text-texte-secondaire",
      )}
    >
      {!valeur && textes.caseVide}
    </button>
  );
}

function Ligne({ ligne, couleurs, onAppliquer }: { ligne: LigneCouleur; couleurs: Couleurs; onAppliquer: (cle: string, partie: "fond" | "texte") => void }) {
  const propre = couleurs[ligne.cle] ?? SANS_COULEUR;
  const resolue = ligne.cleDefaut ? resoudreCouleur(propre, couleurs[ligne.cleDefaut] ?? SANS_COULEUR) : resoudreCouleur(undefined, propre);
  const teinte = resolue ?? ligne.teinteOrigine;
  const ratio = propre.fond && propre.texte && !estLisible(propre.fond, propre.texte) ? contraste(propre.fond, propre.texte) : null;

  return (
    <li className={cn(GRILLE, "border-t border-bordure py-3 first:border-t-0")}>
      <span className="font-mono text-base font-semibold text-marine">{ligne.code}</span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-base text-texte">{ligne.nom}</span>
        <span className="text-sm text-texte-secondaire">{ligne.detail}</span>
        {ratio !== null && (
          <span className="flex items-center gap-1 text-sm font-medium text-erreur">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            {textes.peuLisible(ratioLisible(ratio))}
          </span>
        )}
      </span>
      <span className="col-start-2 flex items-center gap-2 sm:contents">
        <CaseCouleur partie="fond" code={ligne.code} valeur={propre.fond} onAppliquer={() => onAppliquer(ligne.cle, "fond")} />
        <CaseCouleur partie="texte" code={ligne.code} valeur={propre.texte} onAppliquer={() => onAppliquer(ligne.cle, "texte")} />
        <span className={cn("flex h-9 w-20 items-center justify-center rounded border border-bordure text-sm font-bold", classesTeinte(teinte))} style={styleTeinte(teinte)} aria-hidden="true">
          {ligne.code}
        </span>
      </span>
    </li>
  );
}

/** Liste des codes d'un onglet (ou des couleurs par défaut), avec les titres de colonnes sur ordinateur. */
export function ListeCouleurs({ titre, lignes, vide, couleurs, onAppliquer }: {
  titre: string;
  lignes: readonly LigneCouleur[];
  vide?: string;
  couleurs: Couleurs;
  onAppliquer: (cle: string, partie: "fond" | "texte") => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-base font-semibold text-marine">{titre}</h4>
      {lignes.length === 0 ? (
        <p className="rounded-lg border border-dashed border-bordure-champ px-4 py-3 text-sm text-texte-secondaire">{vide}</p>
      ) : (
        <>
          <p className={cn(GRILLE, "hidden px-4 text-sm font-semibold text-texte-secondaire sm:grid")} aria-hidden="true">
            <span>{textes.colonneCode}</span>
            <span>{textes.colonneLibelle}</span>
            <span>{textes.colonneFond}</span>
            <span>{textes.colonneTexte}</span>
            <span>{textes.colonneApercu}</span>
          </p>
          <ul className="rounded-xl border border-bordure bg-surface px-4">
            {lignes.map((ligne) => (
              <Ligne key={ligne.cle} ligne={ligne} couleurs={couleurs} onAppliquer={onAppliquer} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
