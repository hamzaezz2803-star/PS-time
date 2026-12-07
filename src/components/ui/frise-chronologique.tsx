import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Une étape de la frise : icône dans une pastille ronde pleine, titre, moment et détails facultatifs. */
export type ElementFrise = {
  id: string;
  titre: ReactNode;
  /** Moment affiché (ex. « 14:32 ») et sa valeur lisible par les machines. */
  date: string;
  dateIso: string;
  Icone: LucideIcon;
  /** Classes de la pastille pleine (fond et couleur de l'icône), ex. « bg-succes text-sur-couleur ». */
  teinte: string;
  /** Étape mise en avant (la plus récente) : pastille entourée de la couleur principale. */
  estMiseEnAvant?: boolean;
  details?: ReactNode;
  lien?: { href: string; libelle: string };
};

/**
 * Frise chronologique verticale : trait à gauche, pastilles posées dessus. Sans animation au
 * défilement (règles de design) ; la couleur n'est jamais seule, le titre dit toujours l'action.
 */
export function FriseChronologique({ elements, className }: { elements: ElementFrise[]; className?: string }) {
  return (
    <ol className={cn("relative ms-4 border-s-2 border-bordure", className)}>
      {elements.map((element) => (
        <li key={element.id} className="relative ms-8 pb-5 last:pb-0" aria-current={element.estMiseEnAvant ? "step" : undefined}>
          <span
            className={cn(
              "absolute -start-[calc(2rem+1rem+1px)] top-0 flex size-8 items-center justify-center rounded-full ring-4 ring-surface",
              element.teinte,
              element.estMiseEnAvant && "outline-2 outline-offset-2 outline-primaire",
            )}
          >
            <element.Icone className="size-4" aria-hidden="true" />
          </span>
          <div className="flex min-h-8 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-base leading-snug text-texte">{element.titre}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm text-texte-secondaire">
                <time dateTime={element.dateIso} className={cn("tabular-nums", element.estMiseEnAvant && "font-semibold text-texte")}>
                  {element.date}
                </time>
                {element.details}
              </div>
            </div>
            {element.lien && (
              <Link
                href={element.lien.href}
                aria-label={element.lien.libelle}
                title={element.lien.libelle}
                className="flex size-11 shrink-0 items-center justify-center self-start rounded-md text-texte-secondaire transition-colors duration-150 hover:bg-ciel hover:text-primaire focus-visible:outline-2 focus-visible:outline-primaire lg:size-9"
              >
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
