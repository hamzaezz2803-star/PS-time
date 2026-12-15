"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { suivreParcours } from "@/lib/metier/parcours";

const CLE_PARCOURS = "ps-time-parcours";

/** Écrans ouverts dans cet onglet (vide si le stockage du navigateur est indisponible ou illisible). */
export function lireParcours(): string[] {
  try {
    const parcours: unknown = JSON.parse(window.sessionStorage.getItem(CLE_PARCOURS) ?? "[]");
    // Adresses de l'application seulement : jamais un autre site.
    return Array.isArray(parcours) ? parcours.filter((adresse): adresse is string => typeof adresse === "string" && /^\/(?![/\\])/.test(adresse)) : [];
  } catch {
    return [];
  }
}

/** Note chaque écran ouvert, pour le bouton Retour. N'affiche rien. */
export function SuiviParcours() {
  const chemin = usePathname();
  const recherche = useSearchParams().toString();
  useEffect(() => {
    try {
      window.sessionStorage.setItem(CLE_PARCOURS, JSON.stringify(suivreParcours(lireParcours(), recherche ? `${chemin}?${recherche}` : chemin)));
    } catch {
      // Stockage refusé par le navigateur : Retour mène au tableau de bord.
    }
  }, [chemin, recherche]);
  return null;
}
