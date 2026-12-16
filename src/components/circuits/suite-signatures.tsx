import { ChevronRight } from "lucide-react";
import type { EtapeCircuit } from "@/lib/metier/circuits";
import { TEXTES_CIRCUITS as textes } from "@/lib/textes/circuits";
import type { ResponsablePossible } from "@/types";

/** Signataire d'une étape : « N+1 », « N+2 »..., ou le nom du compte choisi. */
export function nomSignataire({ signataire, compteId }: Pick<EtapeCircuit, "signataire" | "compteId">, comptes: ResponsablePossible[]): string {
  const compte = signataire === "compte" ? comptes.find(({ id }) => id === compteId) : undefined;
  if (!compte) return textes.signataire(signataire);
  return compte.estActif ? compte.nom : textes.compteDesactive(compte.nom);
}

/** Étapes d'un circuit sur une ligne : N+1 > N+2 (facultative) > N+3. */
export function SuiteSignatures({ etapes, comptes }: { etapes: EtapeCircuit[]; comptes: ResponsablePossible[] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm font-normal text-texte-secondaire">
      {etapes.map((etape, rang) => (
        <span key={`${etape.signataire}-${etape.compteId ?? rang}`} className="flex items-center gap-1 whitespace-nowrap">
          {rang > 0 && <ChevronRight className="size-4 shrink-0" aria-hidden="true" />}
          <span className="text-texte">{nomSignataire(etape, comptes)}</span>
          {!etape.estObligatoire && <span>({textes.facultative})</span>}
        </span>
      ))}
    </span>
  );
}
