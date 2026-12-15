import { ArrowRight, LogIn, LogOut, MoonStar } from "lucide-react";
import { Pastille } from "@/components/ui/pastille";
import { formaterMinutes } from "@/lib/metier/compteurs/format";
import { heureLisible } from "@/lib/metier/programme";
import { tempsParJour, type Borne, type Couple } from "@/lib/metier/sequence-pointages";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { cn } from "@/lib/utils";

const textes = TEXTES_DETAIL_JOUR.pointages;

/** Une borne du couple : libellé numéroté, heure, ou « Manquante ». Un pointage automatique est marqué comme tel. */
function BorneCouple({ libelle, borne, estEntree }: { libelle: string; borne: Borne | null; estEntree: boolean }) {
  const Icone = estEntree ? LogIn : LogOut;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="flex items-center gap-1.5 text-sm font-medium text-texte-secondaire">
        <Icone className="size-4" aria-hidden="true" />
        {libelle}
      </span>
      {borne ? (
        <span className={cn("text-lg font-semibold tabular-nums", borne.estAutomatique ? "text-texte-secondaire" : "text-texte")}>{heureLisible(borne.minutes)}</span>
      ) : (
        <span className="text-base font-medium text-attention">{textes.manquante}</span>
      )}
      {borne?.estAutomatique && (
        <span>
          <Pastille ton="neutre" Icone={MoonStar}>
            {textes.automatique}
            <span className="sr-only">{` : ${textes.automatiqueAide}`}</span>
          </Pastille>
        </span>
      )}
    </div>
  );
}

/**
 * Récapitulatif de la journée : une carte par couple (Entrée 1 → Sortie 1...), avec sa durée.
 * Les pointages automatiques de minuit (service de nuit) sont distingués des vrais passages.
 */
export function CouplesPointages({ couples }: { couples: Couple[] }) {
  if (couples.length === 0) return <p className="text-base text-texte-secondaire">{textes.aucunCouple}</p>;
  const temps = tempsParJour(couples);
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {couples.map((couple) => (
          <li key={couple.numero} className="flex flex-col gap-2 rounded-lg border border-bordure bg-fond p-3">
            <div className="flex items-start gap-2">
              <BorneCouple libelle={textes.entree(couple.numero)} borne={couple.entree} estEntree />
              <ArrowRight className="mt-7 size-4 shrink-0 text-texte-secondaire" aria-hidden="true" />
              <BorneCouple libelle={textes.sortie(couple.numero)} borne={couple.sortie} estEntree={false} />
            </div>
            {couple.dureeMinutes !== null && <span className="text-sm font-medium tabular-nums text-primaire">{formaterMinutes(couple.dureeMinutes)}</span>}
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-texte-secondaire">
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
