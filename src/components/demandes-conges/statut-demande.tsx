import { Check, CircleCheck, CircleX, Hourglass, X } from "lucide-react";
import { Pastille } from "@/components/ui/pastille";
import { NIVEAUX_VALIDATION } from "@/lib/constantes";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";
import type { DemandeConge } from "@/types";

/** Statut d'une demande : icône et texte, jamais la couleur seule. */
export function StatutDemande({ demande }: { demande: Pick<DemandeConge, "statut" | "niveau"> }) {
  if (demande.statut === "validee") return <Pastille ton="succes" Icone={CircleCheck}>{textes.statuts.validee}</Pastille>;
  if (demande.statut === "refusee") return <Pastille ton="erreur" Icone={CircleX}>{textes.statuts.refusee}</Pastille>;
  return <Pastille ton="attention" Icone={Hourglass}>{textes.statuts.en_attente(demande.niveau)}</Pastille>;
}

/** Les trois niveaux : accordé (nom), refusé (nom et motif) ou en attente. */
export function SuiviValidations({ demande }: { demande: Pick<DemandeConge, "validations"> }) {
  return (
    <ol className="flex flex-col gap-1 text-sm">
      {NIVEAUX_VALIDATION.map((niveau) => {
        const decision = demande.validations.find((validation) => validation.niveau === niveau);
        return (
          <li key={niveau} className="flex items-start gap-1.5">
            <span className="w-16 shrink-0 font-medium text-texte-secondaire">{textes.niveau(niveau)}</span>
            {decision ? (
              <span className={decision.estAccord ? "text-succes" : "text-erreur"}>
                {decision.estAccord ? <Check className="mr-1 inline size-3.5" aria-hidden="true" /> : <X className="mr-1 inline size-3.5" aria-hidden="true" />}
                {decision.estAccord ? textes.decisionValidee(decision.nom) : textes.decisionRefusee(decision.nom)}
                {decision.motif && <span className="block text-texte-secondaire">« {decision.motif} »</span>}
              </span>
            ) : (
              <span className="text-texte-secondaire">{textes.enAttente}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
