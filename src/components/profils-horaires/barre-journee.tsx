import { heureLisible, minutesVersHeure, MINUTES_PAR_JOUR } from "@/lib/metier/programme";
import { BORNES_FENETRE, fenetreDesPlages, plagesDansFenetre, TYPES_PLAGE, type Fenetre, type Plage, type TypePlage } from "@/lib/metier/profil-horaire";
import { TEXTES_PROFILS } from "@/lib/textes/profils-horaires";
import { cn } from "@/lib/utils";

/** Couleur de chaque type de plage (le libellé est toujours donné à côté : légende, info-bulle). */
export const COULEURS_PLAGE: Record<TypePlage, string> = {
  fixe: "bg-plage-fixe",
  variable: "bg-plage-variable",
  extremite: "bg-plage-extremite",
  repas: "bg-plage-repas",
  retard_tolere: "bg-plage-retard-tolere",
  neutralisee: "bg-plage-neutralisee",
  interdite: "bg-plage-interdite",
};

const libelle = (type: TypePlage) => TEXTES_PROFILS.typesPlage[type].libelle;

/** 24 h de minuit à minuit, ou de midi à midi (nuit) : une bande par plage, proportionnelle à sa durée. */
export function BarreJournee({ plages, fenetre = fenetreDesPlages(plages), avecReperes = false, className }: { plages: Plage[]; fenetre?: Fenetre; avecReperes?: boolean; className?: string }) {
  const { debut, fin } = BORNES_FENETRE[fenetre];
  const visibles = plagesDansFenetre(plages, fenetre);
  // Un profil plus long que 24 h (hors des deux vues) garde toute sa durée.
  const total = Math.max(fin, visibles.at(-1)?.fin ?? 0) - debut;
  const pas = total > MINUTES_PAR_JOUR ? 720 : 360;
  const reperes = Array.from({ length: Math.floor(total / pas) + 1 }, (_, rang) => rang * pas);
  return (
    <div className={cn("flex w-full flex-col gap-1", className)}>
      <div className="flex h-4 w-full overflow-hidden rounded-md ring-1 ring-inset ring-bordure" role="img" aria-label={visibles.map((p) => `${heureLisible(p.debut)}-${heureLisible(p.fin)} ${libelle(p.type)}`).join(", ")}>
        {visibles.map((plage) => (
          <span
            key={plage.debut}
            title={`${heureLisible(plage.debut)} – ${heureLisible(plage.fin)} · ${libelle(plage.type)}`}
            className={cn("h-full border-e border-surface last:border-e-0", COULEURS_PLAGE[plage.type])}
            style={{ width: `${((plage.fin - plage.debut) / total) * 100}%` }}
          />
        ))}
      </div>
      {avecReperes && (
        <div className="relative h-4 text-xs tabular-nums text-texte-secondaire" aria-hidden="true">
          {reperes.map((minute) => (
            <span key={minute} className={cn("absolute whitespace-nowrap", minute === 0 ? "" : minute === total ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: `${(minute / total) * 100}%` }}>
              {heureRepere(debut + minute, fenetre)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** « 24:00 » à minuit en fin de journée, sinon l'heure de l'horloge. */
const heureRepere = (minute: number, fenetre: Fenetre) => minutesVersHeure(minute > MINUTES_PAR_JOUR || (minute === MINUTES_PAR_JOUR && fenetre === "nuit") ? minute - MINUTES_PAR_JOUR : minute);

/** Légende des types de plage. */
export function LegendePlages() {
  return (
    <ul className="grid gap-2 text-sm text-texte sm:grid-cols-2">
      {TYPES_PLAGE.map((type) => (
        <li key={type} className="flex items-start gap-2">
          <span className={cn("mt-0.5 size-4 shrink-0 rounded ring-1 ring-inset ring-bordure", COULEURS_PLAGE[type])} aria-hidden="true" />
          <span className="font-medium">{libelle(type)}</span>
        </li>
      ))}
    </ul>
  );
}
