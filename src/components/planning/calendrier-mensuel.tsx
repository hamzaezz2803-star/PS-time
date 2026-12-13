import { formaterJourEnDeux } from "@/lib/formats";
import { codeDuJour, estEnPointille, totaliser, type JourPlanning, type SemaineDuMois } from "@/lib/metier/planning-consultation";
import { formaterDuree } from "@/lib/metier/programme";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";
import { EFFETS_LISIBLES } from "@/lib/textes/evenements";
import { CaseAffectable } from "./case-affectable";
import { couleursDuJour, libelleSansCode, LienJour, MarqueAnomalie } from "./elements-planning";

const textes = TEXTES_PLANNING;

type ProprietesSemaines = { semaines: readonly SemaineDuMois[]; jours: ReadonlyMap<string, JourPlanning>; employeId: string; aujourdhui: string; peutOuvrir: boolean };

/** Code du profil ou de l'événement, sinon « Repos », « Férié »... */
const CodeCase = ({ jour }: { jour: JourPlanning }) => <span className="min-w-0 flex-1 truncate text-sm font-bold">{codeDuJour(jour) ?? libelleSansCode(jour)}</span>;

/** Sous le code : événement, puis théorique et réalisé, sur la même ligne si la place le permet. */
function DetailsCase({ jour }: { jour: JourPlanning }) {
  return (
    <>
      {jour.evenementAffiche && <span className="truncate text-xs font-medium">{`${jour.evenementAffiche.nom}, ${EFFETS_LISIBLES[jour.evenementAffiche.effet].toLowerCase()}`}</span>}
      <span className="flex flex-wrap gap-x-2 text-xs tabular-nums empty:hidden">
        {jour.theoriqueMinutes !== null && <span className="whitespace-nowrap opacity-80">{`${textes.theoriqueCourt} ${formaterDuree(jour.theoriqueMinutes)}`}</span>}
        {jour.travailleMinutes !== null && <span className="whitespace-nowrap font-medium">{`${textes.realiseCourt} ${formaterDuree(jour.travailleMinutes)}`}</span>}
      </span>
    </>
  );
}

/** Une case du calendrier (ordinateur), basse pour limiter le défilement : numéro, code et étoile d'anomalie sur une ligne, puis le détail. */
function CaseJour({ jour, employeId, aujourdhui, peutOuvrir }: { jour: JourPlanning; employeId: string; aujourdhui: string; peutOuvrir: boolean }) {
  const estAujourdhui = jour.jour === aujourdhui;
  return (
    <LienJour
      jour={jour}
      employeId={employeId}
      peutOuvrir={peutOuvrir}
      className={cn(
        "flex h-full min-h-15 flex-col rounded-lg border px-1 py-1 lg:px-2",
        couleursDuJour(jour),
        estEnPointille(jour) ? "border-2 border-dashed border-texte-secondaire" : "border-bordure",
        estAujourdhui && "ring-2 ring-primaire ring-offset-1",
      )}
    >
      <span className="flex min-h-6 items-center gap-0.5 lg:gap-1.5">
        <span className={cn("text-sm font-semibold tabular-nums", estAujourdhui && "flex size-6 items-center justify-center rounded-full bg-primaire text-sur-couleur")}>
          {Number(jour.jour.slice(8))}
        </span>
        <CodeCase jour={jour} />
        <MarqueAnomalie jour={jour} className="max-lg:size-4" />
      </span>
      <DetailsCase jour={jour} />
    </LienJour>
  );
}

/** Colonne « Semaine » : numéro ISO, théorique et réalisé cumulés (comme dans Gestor). */
function CaseSemaine({ numero, jours }: { numero: number; jours: JourPlanning[] }) {
  const totaux = totaliser(jours);
  return (
    <div className="flex h-full flex-col justify-center rounded-lg bg-ciel px-2 py-1 text-marine">
      <span className="text-sm font-bold">{textes.numeroSemaine(numero)}</span>
      <span className="text-xs tabular-nums">{`${textes.theoriqueCourt} ${formaterDuree(totaux.theoriqueMinutes)}`}</span>
      <span className="text-xs font-semibold tabular-nums">{`${textes.realiseCourt} ${formaterDuree(totaux.travailleMinutes)}`}</span>
    </div>
  );
}

const joursDeLaSemaine = (dates: (string | null)[], jours: ReadonlyMap<string, JourPlanning>) =>
  dates.flatMap((date) => (date && jours.get(date) ? [jours.get(date) as JourPlanning] : []));

/** Ordinateur et tablette : sept colonnes (lundi → dimanche) et la colonne Semaine. */
function GrilleSemaines({ semaines, jours, employeId, aujourdhui, peutOuvrir }: ProprietesSemaines) {
  return (
    <div className="hidden md:block" role="table" aria-label={textes.titrePage}>
      <div role="row" className="grid grid-cols-[repeat(7,minmax(0,1fr))_6.5rem] gap-1 pb-1">
        {[...textes.joursSemaine, textes.semaine].map((nom) => (
          <span key={nom} role="columnheader" className="px-1 text-center text-sm font-semibold text-texte-secondaire">{nom}</span>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        {semaines.map((semaine) => (
          <div key={semaine.debut} role="row" className="grid grid-cols-[repeat(7,minmax(0,1fr))_6.5rem] gap-1">
            {semaine.jours.map((date, rang) => {
              const jour = date ? jours.get(date) : undefined;
              return (
                <div key={date ?? `${semaine.debut}-${rang}`} role="cell">
                  {jour ? (
                    <CaseAffectable jour={jour} employeId={employeId}>
                      <CaseJour jour={jour} employeId={employeId} aujourdhui={aujourdhui} peutOuvrir={peutOuvrir} />
                    </CaseAffectable>
                  ) : <div className="h-full min-h-15 rounded-lg bg-canevas/60" aria-label={textes.horsMois} />}
                </div>
              );
            })}
            <div role="cell">
              <CaseSemaine numero={semaine.numero} jours={joursDeLaSemaine(semaine.jours, jours)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Téléphone : une ligne par jour, regroupée par semaine avec ses cumuls. */
function ListeSemaines({ semaines, jours, employeId, aujourdhui, peutOuvrir }: ProprietesSemaines) {
  return (
    <div className="flex flex-col gap-4 md:hidden">
      {semaines.map((semaine) => {
        const joursSemaine = joursDeLaSemaine(semaine.jours, jours);
        const totaux = totaliser(joursSemaine);
        return (
          <section key={semaine.debut} className="flex flex-col gap-1.5">
            <h3 className="flex flex-wrap items-baseline justify-between gap-2 px-1 text-sm text-texte-secondaire">
              <span className="font-bold text-marine">{textes.numeroSemaine(semaine.numero)}</span>
              <span className="tabular-nums">{`${textes.theoriqueCourt} ${formaterDuree(totaux.theoriqueMinutes)} · ${textes.realiseCourt} ${formaterDuree(totaux.travailleMinutes)}`}</span>
            </h3>
            {joursSemaine.map((jour) => {
              const { semaine: nomJour, date } = formaterJourEnDeux(jour.jour);
              return (
                <CaseAffectable key={jour.jour} jour={jour} employeId={employeId}>
                <LienJour
                  jour={jour}
                  employeId={employeId}
                  peutOuvrir={peutOuvrir}
                  className={cn(
                    "flex min-h-14 items-center gap-3 rounded-lg border px-3 py-2",
                    couleursDuJour(jour),
                    estEnPointille(jour) ? "border-2 border-dashed border-texte-secondaire" : "border-bordure",
                    jour.jour === aujourdhui && "ring-2 ring-primaire",
                  )}
                >
                  <span className="flex w-16 shrink-0 flex-col text-sm leading-tight">
                    <span className="font-semibold capitalize">{nomJour}</span>
                    <span className="opacity-80">{date}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <CodeCase jour={jour} />
                    <DetailsCase jour={jour} />
                  </span>
                  <MarqueAnomalie jour={jour} />
                </LienJour>
                </CaseAffectable>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

/** Planning d'un mois ou d'une semaine : grille sur ordinateur, liste sur téléphone. */
export function CalendrierSemaines(proprietes: ProprietesSemaines) {
  return (
    <section className="rounded-xl border border-bordure bg-surface p-3 shadow-carte">
      <GrilleSemaines {...proprietes} />
      <ListeSemaines {...proprietes} />
    </section>
  );
}
