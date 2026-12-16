import { Check, ChevronRight, CircleCheck, CircleX, Hourglass, Minus, X } from "lucide-react";
import { Pastille } from "@/components/ui/pastille";
import { cn } from "@/lib/utils";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";
import type { DemandeConge, EtapeDemande } from "@/types";

/** Statut d'une demande : icône et texte, jamais la couleur seule. En attente : qui doit signer. */
export function StatutDemande({ demande }: { demande: Pick<DemandeConge, "statut" | "etapes"> }) {
  if (demande.statut === "validee") return <Pastille ton="succes" Icone={CircleCheck}>{textes.statuts.validee}</Pastille>;
  if (demande.statut === "refusee") return <Pastille ton="erreur" Icone={CircleX}>{textes.statuts.refusee}</Pastille>;
  return <Pastille ton="attention" Icone={Hourglass}>{textes.statuts.en_attente(demande.etapes.find(({ etat }) => etat === "en_cours")?.nom ?? textes.admin)}</Pastille>;
}

const APPARENCES = {
  accordee: { Icone: Check, classe: "text-succes" },
  refusee: { Icone: X, classe: "text-erreur" },
  en_cours: { Icone: Hourglass, classe: "font-medium text-texte" },
  a_venir: { Icone: ChevronRight, classe: "text-texte-secondaire" },
  passee: { Icone: Minus, classe: "text-texte-secondaire" },
} as const satisfies Record<EtapeDemande["etat"], unknown>;

/** Les étapes dans l'ordre : qui a signé, qui doit signer maintenant, qui signera ensuite. */
export function SuiviSignatures({ etapes }: { etapes: EtapeDemande[] }) {
  return (
    <ol className="flex flex-col gap-1 text-sm">
      {etapes.map((etape) => {
        const { Icone, classe } = APPARENCES[etape.etat];
        return (
          <li key={etape.ordre} className="flex items-start gap-1.5">
            <span className="w-16 shrink-0 font-medium text-texte-secondaire">{textes.signataire(etape.signataire)}</span>
            <Icone className={cn("mt-0.5 size-3.5 shrink-0", classe)} aria-hidden="true" />
            <span className={cn("min-w-0 break-words", classe)}>
              {textes.etats[etape.etat](etape.nom ?? textes.admin)}
              {etape.pour && ` ${textes.pour(etape.pour)}`}
              {etape.motif && <span className="block font-normal text-texte-secondaire">« {etape.motif} »</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
