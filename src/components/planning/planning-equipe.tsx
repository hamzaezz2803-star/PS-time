import Link from "next/link";
import { CHEMIN_PLANNING_VUE } from "@/lib/constantes";
import type { LigneEquipe } from "@/lib/donnees/planning-consultation";
import { formaterJourEnDeux } from "@/lib/formats";
import { codeDuJour, totaliser, type JourPlanning } from "@/lib/metier/planning-consultation";
import { formaterDuree } from "@/lib/metier/programme";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";
import { CaseDeplacable } from "./deplacement-evenement";
import { couleursDuJour, evenementDuJour, libelleSansCode, LienJour, MarqueAnomalie } from "./elements-planning";

const textes = TEXTES_PLANNING;

type Proprietes = { lignes: readonly LigneEquipe[]; jours: readonly string[]; vue: "hebdomadaire" | "mensuel"; aujourdhui: string; peutOuvrir: boolean };

/** Planning d'une équipe (département ou groupe) : une ligne par employé, une colonne par jour, totaux à droite. */
export function PlanningEquipe({ lignes, jours, vue, aujourdhui, peutOuvrir }: Proprietes) {
  const estCompact = vue === "mensuel";
  return (
    <section className="overflow-hidden rounded-xl border border-bordure bg-surface shadow-carte">
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{textes.equipe.legendeTableau}</caption>
          <thead className="bg-fond text-texte-secondaire">
            <tr>
              <th scope="col" className="sticky start-0 z-10 min-w-40 border-b border-bordure bg-fond px-3 py-2.5 text-start font-semibold">{textes.selection.employe}</th>
              {jours.map((jour) => (
                <EnTeteJour key={jour} jour={jour} estAujourdhui={jour === aujourdhui} estCompact={estCompact} />
              ))}
              <th scope="col" className="border-b border-bordure px-3 py-2.5 text-end font-semibold">{textes.equipe.total}</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((ligne) => (
              <LigneEmploye key={ligne.employe.id} ligne={ligne} vue={vue} aujourdhui={aujourdhui} peutOuvrir={peutOuvrir} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function EnTeteJour({ jour, estAujourdhui, estCompact }: { jour: string; estAujourdhui: boolean; estCompact: boolean }) {
  const { semaine, date } = formaterJourEnDeux(jour);
  return (
    <th scope="col" className={cn("border-b border-bordure px-1 py-2 text-center font-semibold", estAujourdhui && "text-primaire")}>
      <span className="block capitalize">{estCompact ? semaine.slice(0, 2) : semaine}</span>
      <span className="block font-normal tabular-nums">{estCompact ? Number(jour.slice(8)) : date}</span>
    </th>
  );
}

function LigneEmploye({ ligne: { employe, jours }, vue, aujourdhui, peutOuvrir }: { ligne: LigneEquipe; vue: Proprietes["vue"]; aujourdhui: string; peutOuvrir: boolean }) {
  const totaux = totaliser(jours);
  const periode = vue === "mensuel" ? `mois=${jours[0]?.jour.slice(0, 7)}` : `semaine=${jours[0]?.jour}`;
  return (
    <tr className="group">
      <th scope="row" className="sticky start-0 z-10 border-b border-bordure bg-surface px-3 py-2 text-start font-normal group-hover:bg-fond">
        <Link href={`${CHEMIN_PLANNING_VUE(vue)}?par=employe&employe=${employe.id}&${periode}`} className="block rounded-md font-semibold text-marine hover:text-primaire hover:underline focus-visible:outline-2 focus-visible:outline-primaire">
          {employe.nomComplet}
        </Link>
        <span className="block font-mono text-sm tabular-nums text-texte-secondaire">{employe.matricule}</span>
      </th>
      {jours.map((jour) => (
        <td key={jour.jour} className="border-b border-bordure p-1 align-middle group-hover:bg-fond">
          <CaseDeplacable employeId={employe.id} jour={jour.jour} saisie={jour.saisie} evenement={evenementDuJour(jour)}>
            <CaseEquipe jour={jour} employeId={employe.id} estCompact={vue === "mensuel"} estAujourdhui={jour.jour === aujourdhui} peutOuvrir={peutOuvrir} />
          </CaseDeplacable>
        </td>
      ))}
      <td className="border-b border-bordure px-3 py-2 text-end tabular-nums group-hover:bg-fond">
        <span className="block whitespace-nowrap font-semibold text-marine">{formaterDuree(totaux.travailleMinutes)}</span>
        <span className="block whitespace-nowrap text-texte-secondaire">{textes.equipe.surTheorique(formaterDuree(totaux.theoriqueMinutes))}</span>
      </td>
    </tr>
  );
}

/** Semaine : code et réalisé ; mois : code seul, détail dans l'info-bulle. */
function CaseEquipe({ jour, employeId, estCompact, estAujourdhui, peutOuvrir }: { jour: JourPlanning; employeId: string; estCompact: boolean; estAujourdhui: boolean; peutOuvrir: boolean }) {
  const code = codeDuJour(jour);
  return (
    <LienJour
      jour={jour}
      employeId={employeId}
      peutOuvrir={peutOuvrir}
      className={cn(
        "relative flex flex-col items-center justify-center rounded-md border text-center",
        estCompact ? "min-h-11 min-w-10 px-0.5" : "min-h-16 min-w-24 gap-0.5 px-1",
        couleursDuJour(jour),
        jour.aEvenementEnHeures ? "border-2 border-dashed border-texte-secondaire" : "border-bordure",
        estAujourdhui && "ring-2 ring-primaire",
      )}
    >
      <span className={cn("font-bold", !code && "font-medium")}>{code ?? (estCompact ? textes.equipe.courts[jour.ferie ? "ferie" : jour.estSansPlanning ? "aucun" : "repos"] : libelleSansCode(jour))}</span>
      {!estCompact && jour.travailleMinutes !== null && <span className="text-sm font-medium tabular-nums text-texte">{formaterDuree(jour.travailleMinutes)}</span>}
      <MarqueAnomalie jour={jour} className={cn("absolute -end-1 -top-1", estCompact && "size-4")} />
    </LienJour>
  );
}
