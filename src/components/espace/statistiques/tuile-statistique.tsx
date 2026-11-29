import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Teinte d'une tuile : seule l'icône porte la couleur du statut, le fond reste neutre. */
export type TonTuile = "succes" | "attention" | "erreur" | "primaire" | "justifie";

const TONS: Record<TonTuile, { icone: string }> = {
  succes: { icone: "text-succes" },
  attention: { icone: "text-attention" },
  erreur: { icone: "text-erreur" },
  primaire: { icone: "text-primaire" },
  justifie: { icone: "text-graphe-justifie" },
};

/**
 * Chiffre clé : grande icône, valeur en grand, libellé et précision dessous. L'icône et le libellé
 * portent le sens, jamais la couleur seule. `visuel` (anneau, jauge) s'affiche à côté de l'icône ou
 * sous le texte (`visuelEnBas`).
 */
export function TuileStatistique({
  libelle,
  valeur,
  detail,
  Icone,
  ton,
  visuel,
  visuelEnBas = false,
  className,
}: {
  libelle: string;
  valeur: string;
  detail: string;
  Icone: LucideIcon;
  ton: TonTuile;
  visuel?: ReactNode;
  visuelEnBas?: boolean;
  className?: string;
}) {
  const teinte = TONS[ton];
  return (
    <div className={cn("flex flex-col rounded-xl border border-bordure bg-surface p-4 shadow-carte", className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <Icone className={cn("size-7 shrink-0 stroke-[1.75]", teinte.icone)} aria-hidden="true" />
        {!visuelEnBas && visuel}
      </div>
      <span className="text-3xl font-semibold tracking-tight text-marine tabular-nums">{valeur}</span>
      <span className="mt-1 text-base font-medium text-texte">{libelle}</span>
      <span className="text-sm text-texte-secondaire">{detail}</span>
      {visuelEnBas && visuel && <div className="mt-auto pt-3">{visuel}</div>}
    </div>
  );
}
