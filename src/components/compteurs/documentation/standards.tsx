import { ChevronRight } from "lucide-react";
import { ExplicationStandard } from "@/components/compteurs/explication-standard";
import { Pastille } from "@/components/ui/pastille";
import { nomCourt } from "@/lib/metier/compteurs/format";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import { TEXTES_DOCUMENTATION_COMPTEURS } from "@/lib/textes/documentation-compteurs";
import type { Compteur } from "@/types";

/** Compteurs standards de l'installation : chacun se déplie sur son algorithme et son explication. */
export function Standards({ compteurs }: { compteurs: readonly Compteur[] }) {
  const standards = compteurs.filter((compteur) => compteur.pack !== null);
  if (standards.length === 0) return <p className="text-base text-texte-secondaire">{TEXTES_DOCUMENTATION_COMPTEURS.standards.vide}</p>;
  return (
    <ul className="divide-y divide-bordure rounded-lg border border-bordure">
      {standards.map((compteur) => (
        <li key={compteur.id}>
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-3.5 py-2 text-base hover:bg-fond focus-visible:outline-2 focus-visible:outline-primaire">
              <ChevronRight className="size-4 shrink-0 text-texte-secondaire group-open:rotate-90" aria-hidden="true" />
              <span className="w-9 shrink-0 font-mono text-sm text-primaire">{nomCourt(compteur.nomCourt, "V")}</span>
              <span className="min-w-0 flex-1 font-medium text-texte">{compteur.nom}</span>
              <Pastille ton={compteur.estActif ? "succes" : "neutre"}>{compteur.estActif ? TEXTES_COMPTEURS.actif : TEXTES_COMPTEURS.inactif}</Pastille>
            </summary>
            <div className="flex flex-col gap-3 px-3.5 pb-4">
              {compteur.description && <p className="text-base text-texte">{compteur.description}</p>}
              <code className="whitespace-pre-wrap break-words rounded-md bg-fond px-3 py-2 font-mono text-sm text-texte ring-1 ring-inset ring-bordure">{compteur.formule}</code>
              {compteur.pack && <ExplicationStandard fiche={compteur.pack} />}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
