import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { formaterJour, initiales } from "@/lib/formats";
import type { DetailJour } from "@/types";

/** Cadre commun des cartes : titre avec icône, contenu. */
export function Carte({ titre, Icone, action, children }: { titre: string; Icone: LucideIcon; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col rounded-xl border border-bordure bg-surface shadow-carte">
      <div className="flex items-center gap-2.5 border-b border-bordure px-4 py-3 sm:px-5">
        <span className="flex size-8 items-center justify-center rounded-md bg-ciel text-primaire">
          <Icone className="size-4" aria-hidden="true" />
        </span>
        <h2 className="flex-1 text-base font-semibold text-marine">{titre}</h2>
        {action}
      </div>
      <div className="flex-1 p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** Nom, matricule, département et date affichée. */
export function EnTeteEmploye({ detail }: { detail: DetailJour }) {
  const { employe } = detail;
  return (
    // Une seule ligne compacte : moins de défilement avant les pointages.
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="flex size-9 items-center justify-center rounded-lg bg-primaire text-sm font-semibold text-sur-couleur" aria-hidden="true">
        {initiales(employe.nomComplet)}
      </span>
      <h2 className="text-lg font-semibold text-marine">{employe.nomComplet}</h2>
      <p className="flex-1 text-sm text-texte-secondaire">
        <span className="font-mono tabular-nums">{employe.matricule}</span> · {employe.departement}
      </p>
      <p className="rounded-md bg-ciel px-2.5 py-1 text-sm font-semibold text-marine tabular-nums">{formaterJour(detail.date)}</p>
    </div>
  );
}
