"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { CLE_MODE_AFFICHAGE } from "@/lib/mode-affichage";
import { TEXTES_NAVIGATION } from "@/lib/textes/navigation";

const textes = TEXTES_NAVIGATION.mode;

/** Suit l'attribut data-mode de <html> (posé avant l'affichage par le script de app/layout.tsx). */
function surChangementDeMode(rappel: () => void) {
  const observateur = new MutationObserver(rappel);
  observateur.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
  return () => observateur.disconnect();
}
const lireModeSombre = () => document.documentElement.dataset.mode === "sombre";

/** Bouton de la barre du haut : passe du mode clair au mode sombre, et inversement. */
export function BasculeMode() {
  const estSombre = useSyncExternalStore(surChangementDeMode, lireModeSombre, () => false);

  const basculer = () => {
    const sombre = !estSombre;
    if (sombre) document.documentElement.dataset.mode = "sombre";
    else delete document.documentElement.dataset.mode;
    try {
      localStorage.setItem(CLE_MODE_AFFICHAGE, sombre ? "sombre" : "clair");
    } catch {
      // Stockage refusé (navigation privée) : le mode vaut pour cette page seulement.
    }
  };

  const libelle = estSombre ? textes.passerClair : textes.passerSombre;
  return (
    <button
      type="button"
      onClick={basculer}
      aria-label={libelle}
      title={libelle}
      className="flex size-11 items-center justify-center rounded-lg text-texte-secondaire transition-colors duration-150 hover:bg-canevas hover:text-texte focus-visible:outline-2 focus-visible:outline-primaire lg:size-9"
    >
      {estSombre ? <Sun className="size-[18px]" aria-hidden="true" /> : <Moon className="size-[18px]" aria-hidden="true" />}
    </button>
  );
}
