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
 * Frise chronologique verticale : une pastille par étape, reliée à la suivante par un trait.
 * Pastille et texte sont côte à côte (flex) : rien ne se chevauche, quelle que soit la largeur.
 * Sans animation (règles de design) ; la couleur n'est jamais seule, le titre dit toujours l'action.
 */
export function FriseChronologique({ elements, className }: { elements: ElementFrise[]; className?: string }) {
  return (
    <ol className={cn("flex flex-col", className)}>
      {elements.map((element) => (
        <li key={element.id} className="group relative flex gap-3 pb-4 last:pb-0" aria-current={element.estMiseEnAvant ? "step" : undefined}>
          {/* Trait vers l'étape suivante, centré sous la pastille (absent après la dernière). */}
          <span className="absolute start-[15px] top-9 bottom-1 w-0.5 rounded-full bg-bordure group-last:hidden" aria-hidden="true" />
          <span
            className={cn(
              "relative flex size-8 shrink-0 items-center justify-center rounded-full",
              element.teinte,
              element.estMiseEnAvant && "outline-2 outline-offset-2 outline-primaire",
            )}
          >
            <element.Icone className="size-4" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-1 items-start justify-between gap-3 rounded-lg px-2 py-1 transition-colors duration-150 hover:bg-fond">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className={cn("text-base leading-snug text-texte", element.estMiseEnAvant && "font-semibold text-marine")}>{element.titre}</p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-texte-secondaire">
                <time dateTime={element.dateIso} className="font-medium tabular-nums text-texte">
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
                className="flex size-11 shrink-0 items-center justify-center rounded-md text-texte-secondaire transition-colors duration-150 hover:bg-ciel hover:text-primaire focus-visible:outline-2 focus-visible:outline-primaire lg:size-9"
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
