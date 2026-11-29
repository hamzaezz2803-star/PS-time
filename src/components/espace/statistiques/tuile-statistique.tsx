import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Teinte d'une tuile : seule l'icône porte la couleur du statut, le fond reste neutre. */
export type TonTuile = "succes" | "attention" | "erreur" | "primaire" | "justifie";

const ICONES: Record<TonTuile, string> = {
  succes: "text-succes",
  attention: "text-attention",
  erreur: "text-erreur",
  primaire: "text-primaire",
  justifie: "text-graphe-justifie",
};

/**
 * Chiffre clé : libellé avec sa petite icône, valeur en grand, précision dessous, puis un `visuel`
 * facultatif (barre, jauge). L'icône et le libellé portent le sens, jamais la couleur seule.
 */
export function TuileStatistique({
  libelle,
  valeur,
  detail,
  Icone,
  ton,
  visuel,
}: {
  libelle: string;
  valeur: string;
  detail: string;
  Icone: LucideIcon;
  ton: TonTuile;
  visuel?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-bordure bg-surface p-4 shadow-carte">
      <span className="flex items-center gap-2 text-sm font-medium text-texte-secondaire">
        <Icone className={cn("size-4 shrink-0", ICONES[ton])} aria-hidden="true" />
        <span className="truncate" title={libelle}>{libelle}</span>
      </span>
      <span className="text-3xl font-semibold tracking-tight text-marine tabular-nums">{valeur}</span>
      <span className="text-sm text-texte-secondaire">{detail}</span>
      {visuel && <span className="mt-auto pt-2">{visuel}</span>}
    </div>
  );
}
