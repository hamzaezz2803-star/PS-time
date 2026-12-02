import type { CSSProperties } from "react";
import { estCouleurLibre, type TeinteCase } from "@/lib/metier/couleurs-planning";
import { CLASSES_PALETTE } from "./palette";

/** Classes d'une case du planning : couleur d'origine (thème, contrastes vérifiés) ; rien pour une couleur choisie. */
export function classesTeinte(teinte: TeinteCase): string {
  if (estCouleurLibre(teinte)) return "";
  if (teinte === "travail") return "bg-surface text-marine";
  if (teinte === "sans_planning") return "bg-canevas text-texte-secondaire";
  return CLASSES_PALETTE[teinte].teinte;
}

/** Couleur choisie dans Apparence (fond et texte libres, lisibles ensemble) : posée en style. */
export const styleTeinte = (teinte: TeinteCase): CSSProperties | undefined => (estCouleurLibre(teinte) ? { backgroundColor: teinte.fond, color: teinte.texte } : undefined);
