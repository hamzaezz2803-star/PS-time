import Link from "next/link";
import { Hand, Smartphone } from "lucide-react";
import { MoyenPointageBadgeuse } from "@/components/detail-jour/moyen-pointage";
import { CHEMIN_DETAIL_JOUR } from "@/lib/constantes";
import type { DernierPointage } from "@/lib/donnees/pointages";
import { formaterHeure, initiales } from "@/lib/formats";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { TEXTES_EXCEPTIONS } from "@/lib/textes/exceptions";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { cn } from "@/lib/utils";

const textes = TEXTES_PRESENCE.statistiques.graphiques.derniers;
const etats: Record<string, string> = TEXTES_EXCEPTIONS.pointages.etats;
const { manuel, distance } = TEXTES_DETAIL_JOUR.pointages;
const origines: Record<string, string> = { manuel, distance };
const ICONES_ORIGINE = { manuel: Hand, distance: Smartphone } as const;

/** Derniers pointages du jour (vraies données), du plus récent au plus ancien ; lien vers le Détail jour si la page est accordée. */
export function DerniersPointages({ lignes, jour, avecLien }: { lignes: DernierPointage[]; jour: string; avecLien: boolean }) {
  return (
    <section aria-labelledby="titre-derniers" className="flex flex-col gap-3">
      <h3 id="titre-derniers" className="text-base font-semibold text-marine">{textes.titre}</h3>
      {lignes.length === 0 ? (
        <p className="rounded-lg bg-fond px-3 py-4 text-sm text-texte-secondaire">{textes.vide}</p>
      ) : (
        <ol className="flex flex-col">
          {lignes.map((ligne) => {
            const Icone = ICONES_ORIGINE[ligne.source as keyof typeof ICONES_ORIGINE] ?? Hand;
            const nom = `${ligne.prenom} ${ligne.nom}`;
            const contenu = (
              <>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-ciel text-sm font-semibold text-marine" aria-hidden="true">{initiales(nom)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-texte">{nom}</span>
                  <span className="block truncate text-sm text-texte-secondaire">{etats[ligne.etat] ?? ligne.etat}</span>
                  <span className="flex items-center gap-1.5 text-sm text-texte-secondaire">
                    {ligne.source === "badgeuse" ? <MoyenPointageBadgeuse moyen={ligne.moyen} /> : (
                      <>
                        <Icone className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{origines[ligne.source] ?? ligne.source}</span>
                      </>
                    )}
                  </span>
                </span>
                <time dateTime={ligne.horodatage.toISOString()} className="shrink-0 text-sm font-semibold tabular-nums text-marine">{formaterHeure(ligne.horodatage)}</time>
              </>
            );
            const classes = "flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5";
            return (
              <li key={ligne.id} className="border-t border-bordure first:border-t-0">
                {avecLien ? (
                  <Link href={`${CHEMIN_DETAIL_JOUR}?employe=${ligne.employeId}&date=${jour}`} className={cn(classes, "transition-colors duration-150 hover:bg-fond focus-visible:outline-2 focus-visible:outline-primaire")}>
                    {contenu}
                  </Link>
                ) : (
                  <div className={classes}>{contenu}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
