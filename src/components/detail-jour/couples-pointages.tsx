import { ArrowRight, MoonStar } from "lucide-react";
import { formaterMinutes } from "@/lib/metier/compteurs/format";
import { heureLisible } from "@/lib/metier/programme";
import { tempsParJour, type Borne, type Couple } from "@/lib/metier/sequence-pointages";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { cn } from "@/lib/utils";

const textes = TEXTES_DETAIL_JOUR.pointages;

/** Une borne du couple : libellé numéroté et heure, ou « Manquante ». Un pointage automatique est marqué d'une lune. */
function BorneCouple({ libelle, borne }: { libelle: string; borne: Borne | null }) {
  return (
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-sm text-texte-secondaire">{libelle}</span>
      {borne ? (
        <span className={cn("inline-flex items-center gap-1 text-base font-semibold tabular-nums", borne.estAutomatique ? "text-texte-secondaire" : "text-texte")}>
          {heureLisible(borne.minutes)}
          {borne.estAutomatique && (
            <span title={textes.automatiqueAide}>
              <MoonStar className="size-3.5" aria-hidden="true" />
              <span className="sr-only">{` ${textes.automatique} : ${textes.automatiqueAide}`}</span>
            </span>
          )}
        </span>
      ) : (
        <span className="text-sm font-semibold text-attention">{textes.manquante}</span>
      )}
    </span>
  );
}

/**
 * Récapitulatif compact de la journée : une ligne par couple (Entrée 1 08:00 → Sortie 1 12:00, durée),
 * côte à côte, puis le total. Les pointages automatiques de minuit (service de nuit) sont distingués.
 */
export function CouplesPointages({ couples }: { couples: Couple[] }) {
  if (couples.length === 0) return <p className="text-sm text-texte-secondaire">{textes.aucunCouple}</p>;
  const temps = tempsParJour(couples);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul className="contents">
        {couples.map((couple) => (
          <li key={couple.numero} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-bordure bg-fond px-3 py-1.5">
            <BorneCouple libelle={textes.entree(couple.numero)} borne={couple.entree} />
            <ArrowRight className="size-3.5 shrink-0 text-texte-secondaire" aria-hidden="true" />
            <BorneCouple libelle={textes.sortie(couple.numero)} borne={couple.sortie} />
            {couple.dureeMinutes !== null && <span className="rounded bg-ciel px-1.5 text-sm font-semibold tabular-nums text-primaire">{formaterMinutes(couple.dureeMinutes)}</span>}
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-3 px-1 text-sm tabular-nums text-texte-secondaire">
        <span className="font-semibold text-texte">{textes.tempsTotal(formaterMinutes(temps.jour + temps.lendemain))}</span>
        {temps.lendemain > 0 && (
          <>
            <span>{textes.tempsJour(formaterMinutes(temps.jour))}</span>
            <span>{textes.tempsLendemain(formaterMinutes(temps.lendemain))}</span>
          </>
        )}
      </p>
    </div>
  );
}
