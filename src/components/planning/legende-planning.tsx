import { Asterisk } from "lucide-react";
import type { CSSProperties } from "react";
import type { CategorieCouleurPlanning } from "@/lib/constantes";
import type { CodeColore, CouleurCase } from "@/lib/metier/couleurs-planning";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";

const textes = TEXTES_PLANNING.legende;

function Element({ apercu, libelle, couleur }: { apercu: string; libelle: string; couleur?: CouleurCase | null }) {
  const style: CSSProperties | undefined = couleur ? { backgroundColor: couleur.fond } : undefined;
  return (
    <li className="flex items-center gap-2">
      <span className={cn("inline-block h-5 w-8 shrink-0 rounded", apercu)} style={style} aria-hidden="true" />
      <span>{libelle}</span>
    </li>
  );
}

/** Légende des couleurs et des marques : jamais la couleur seule (codes écrits, étoile, pointillé). Puis les codes à couleur choisie affichés. */
export function LegendePlanning({ codesColores, couleursDefaut }: { codesColores: readonly CodeColore[]; couleursDefaut: Readonly<Record<CategorieCouleurPlanning, CouleurCase | null>> }) {
  return (
    <section className="rounded-xl border border-bordure bg-surface px-4 py-3 shadow-carte sm:px-5">
      <h2 className="mb-2 text-sm font-semibold text-marine">{textes.titre}</h2>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-texte-secondaire">
        <Element apercu="border border-bordure bg-surface" libelle={textes.horaire} couleur={couleursDefaut.travail} />
        <Element apercu="bg-regle-orange-fond border border-regle-orange/40" libelle={textes.absence} couleur={couleursDefaut.absence} />
        <Element apercu="bg-regle-turquoise-fond border border-regle-turquoise/40" libelle={textes.presence} couleur={couleursDefaut.presence} />
        <Element apercu="bg-regle-vert-fond border border-regle-vert/40" libelle={textes.repos} couleur={couleursDefaut.repos} />
        <Element apercu="bg-canevas border border-bordure" libelle={textes.aucunHoraire} />
        <Element apercu="border-2 border-dashed border-texte-secondaire" libelle={textes.enHeures} />
        <Element apercu="ring-2 ring-primaire" libelle={textes.aujourdhui} />
        <li className="flex items-center gap-2">
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-erreur text-sur-couleur" aria-hidden="true">
            <Asterisk className="size-3.5" />
          </span>
          <span>{textes.anomalie}</span>
        </li>
      </ul>
      {codesColores.length > 0 && (
        <>
          <h3 className="mb-2 mt-3 text-sm font-semibold text-marine">{textes.couleursChoisies}</h3>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-texte-secondaire">
            {codesColores.map((code) => (
              <Element key={`${code.genre}-${code.code}`} apercu="border border-bordure" couleur={code.couleur} libelle={textes.codeColore(code.code, code.nom)} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
