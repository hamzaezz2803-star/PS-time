import Link from "next/link";
import { cn } from "@/lib/utils";

/** Contrôle segmenté de périodes (liens) : un seul groupe, la période active en relief. */
export function ChoixPeriode({
  periodes,
  periode,
  lien,
  libelle,
  texte,
}: {
  periodes: readonly number[];
  periode: number;
  lien: (jours: number) => string;
  libelle: string;
  texte: (jours: number) => string;
}) {
  return (
    <nav aria-label={libelle} className="inline-flex rounded-lg border border-bordure bg-canevas p-1">
      {periodes.map((jours) => (
        <Link
          key={jours}
          href={lien(jours)}
          scroll={false}
          aria-current={jours === periode ? "true" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-8",
            jours === periode ? "bg-surface text-marine shadow-carte" : "text-texte-secondaire hover:text-texte",
          )}
        >
          {texte(jours)}
        </Link>
      ))}
    </nav>
  );
}
