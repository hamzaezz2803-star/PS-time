import Link from "next/link";
import { ChevronRight, ClockAlert, LogOut, UserX, type LucideIcon } from "lucide-react";
import { Pastille } from "@/components/ui/pastille";
import { ANOMALIES_AFFICHEES_MAX, CHEMIN_DETAIL_JOUR, CHEMIN_PLANNING_VUE } from "@/lib/constantes";
import { formaterJourCourt } from "@/lib/formats";
import { compterAnomalies, type LigneAnomalie } from "@/lib/metier/anomalies";
import type { Anomalie } from "@/lib/metier/planning-consultation";
import { formaterDuree } from "@/lib/metier/programme";
import { chaineRecherche } from "@/lib/metier/recherche";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { cn } from "@/lib/utils";

const textes = TEXTES_PRESENCE.statistiques.graphiques.anomalies;
const ICONES: Record<Anomalie, LucideIcon> = { absence: UserX, retard: ClockAlert, sortie_manquante: LogOut };
const TONS = { absence: "erreur", retard: "attention", sortie_manquante: "attention" } as const satisfies Record<Anomalie, string>;
// Une seule ligne par anomalie : la carte reste basse (demande du responsable du 08/12/2026).
const CLASSES_LIGNE = "flex min-h-11 items-center gap-2 rounded-md px-2 py-1 lg:min-h-9";

/** Page où l'on corrige : le Détail jour (pointage manquant), sinon le Planning du mois (affecter un événement). */
export type DestinationAnomalie = "detail_jour" | "planning" | null;

function lienCorrection(ligne: LigneAnomalie, destination: DestinationAnomalie): string | null {
  if (destination === "detail_jour") return `${CHEMIN_DETAIL_JOUR}${chaineRecherche({ employe: ligne.employeId, date: ligne.jour })}`;
  if (destination === "planning") return `${CHEMIN_PLANNING_VUE("mensuel")}${chaineRecherche({ par: "employe", employe: ligne.employeId, mois: ligne.jour.slice(0, 7) })}`;
  return null;
}

/**
 * Anomalies de la période à corriger (absence non justifiée, retard, sortie manquante), les plus
 * récentes d'abord. Un clic mène à la page où l'on corrige la journée de l'employé.
 */
export function AnomaliesACorriger({ lignes, destination }: { lignes: LigneAnomalie[]; destination: DestinationAnomalie }) {
  const totaux = compterAnomalies(lignes);
  const affichees = lignes.slice(0, ANOMALIES_AFFICHEES_MAX);
  return (
    <section aria-labelledby="titre-anomalies" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="titre-anomalies" className="text-base font-semibold text-marine">
          {textes.titre} <span className="ms-1 rounded-md bg-fond px-2 py-0.5 text-sm font-medium tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">{textes.total(lignes.length)}</span>
        </h3>
        {lignes.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {(Object.keys(totaux) as Anomalie[]).map((anomalie) => (
              <li key={anomalie}>
                <Pastille ton={TONS[anomalie]} Icone={ICONES[anomalie]}>{`${textes.types[anomalie]} : ${totaux[anomalie]}`}</Pastille>
              </li>
            ))}
          </ul>
        )}
      </div>
      {lignes.length === 0 ? (
        <p className="rounded-lg bg-fond px-3 py-4 text-sm text-texte-secondaire">{textes.vide}</p>
      ) : (
        <>
          {lignes.length > affichees.length && <p className="text-sm text-texte-secondaire">{textes.affichees(affichees.length, lignes.length)}</p>}
          {/* Défilable aussi au clavier ; deux colonnes sur grand écran pour limiter le défilement. */}
          <ol tabIndex={0} aria-labelledby="titre-anomalies" className="grid max-h-48 grid-cols-1 gap-x-6 overflow-y-auto overscroll-contain pe-1 focus-visible:outline-2 focus-visible:outline-primaire lg:grid-cols-2 2xl:grid-cols-3">
            {affichees.map((ligne) => {
              const lien = lienCorrection(ligne, destination);
              const cle = `${ligne.employeId}-${ligne.jour}-${ligne.anomalie}`;
              return (
                <li key={cle} className="border-t border-bordure">
                  {lien ? (
                    <Link
                      href={lien}
                      aria-label={textes.corriger(ligne.nomComplet, formaterJourCourt(ligne.jour))}
                      className={cn(CLASSES_LIGNE, "transition-colors duration-150 hover:bg-fond focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaire")}
                    >
                      <ContenuLigne ligne={ligne} />
                      <ChevronRight className="size-4 shrink-0 text-texte-secondaire" aria-hidden="true" />
                    </Link>
                  ) : (
                    <div className={CLASSES_LIGNE}>
                      <ContenuLigne ligne={ligne} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}

function ContenuLigne({ ligne }: { ligne: LigneAnomalie }) {
  const libelle = ligne.anomalie === "retard" && ligne.retardMinutes ? textes.retardDe(formaterDuree(ligne.retardMinutes)) : textes.types[ligne.anomalie];
  return (
    <>
      <span className="w-20 shrink-0 text-sm tabular-nums text-texte-secondaire">{formaterJourCourt(ligne.jour)}</span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-texte" title={`${ligne.nomComplet} (${ligne.matricule}) · ${ligne.departement}`}>
        {ligne.nomComplet}
      </span>
      <Pastille ton={TONS[ligne.anomalie]} Icone={ICONES[ligne.anomalie]}>{libelle}</Pastille>
    </>
  );
}
