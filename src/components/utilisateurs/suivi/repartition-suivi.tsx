import type { LucideIcon } from "lucide-react";
import type { PartRepartition } from "@/lib/metier/suivi-utilisateurs";
import { TEXTES_UTILISATEURS } from "@/lib/textes/utilisateurs";

const textes = TEXTES_UTILISATEURS.suivi;

/** Répartition des actions en barres horizontales, libellé et valeur toujours écrits. */
export function RepartitionSuivi<C extends string>({
  titre,
  parts,
  libelle,
  Icone,
}: {
  titre: string;
  parts: PartRepartition<C>[];
  libelle: (cle: C) => string;
  Icone?: (cle: C) => LucideIcon;
}) {
  const plusGrand = Math.max(1, ...parts.map((part) => part.total));
  return (
    <section aria-label={titre} className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte">
      <h2 className="text-base font-semibold text-marine">{titre}</h2>
      {parts.length === 0 ? (
        <p className="text-sm text-texte-secondaire">{textes.aucuneAction}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {parts.map((part) => {
            const IconePart = Icone?.(part.cle);
            return (
              <li key={part.cle} className="flex flex-col gap-1.5">
                <span className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 font-medium text-texte">
                    {IconePart && <IconePart className="size-4 text-texte-secondaire" aria-hidden="true" />}
                    {libelle(part.cle)}
                  </span>
                  <span className="tabular-nums text-texte-secondaire">{textes.valeur(part.total, part.pourcentage)}</span>
                </span>
                <span className="h-2 overflow-hidden rounded-sm bg-canevas" aria-hidden="true">
                  <span className="block h-full rounded-sm bg-primaire" style={{ width: `${(part.total / plusGrand) * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
