"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { TEXTES_DOCUMENTATION_COMPTEURS as textes } from "@/lib/textes/documentation-compteurs";

/** Copie un algorithme ; le libellé du bouton dit si la copie a réussi. */
export function BoutonCopier({ texte, nom }: { texte: string; nom: string }) {
  const [etat, setEtat] = useState<"pret" | "copie" | "echec">("pret");
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte);
      setEtat("copie");
    } catch {
      // Presse-papiers refusé par le navigateur : l'algorithme reste sélectionnable à la main.
      setEtat("echec");
    }
  };
  const Icone = etat === "copie" ? Check : Copy;
  return (
    <>
      <Bouton variante="contour" onClick={copier} aria-label={textes.copierAlgorithme(nom)} className="shrink-0 px-3 text-sm">
        <Icone className="size-4" aria-hidden="true" />
        {etat === "pret" ? textes.copier : etat === "copie" ? textes.copie : textes.copieImpossible}
      </Bouton>
      <span role="status" className="sr-only">{etat === "copie" ? textes.copie : etat === "echec" ? textes.copieImpossible : ""}</span>
    </>
  );
}
