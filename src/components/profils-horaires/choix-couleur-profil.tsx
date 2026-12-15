import { Ban, Check } from "lucide-react";
import { nomCouleur } from "@/components/apparence/choix-couleur";
import { MessageErreur } from "@/components/ui/message-erreur";
import { NUANCIER_PLANNING } from "@/lib/constantes";
import { texteLisible } from "@/lib/metier/couleurs-planning";
import { TEXTES_PROFILS } from "@/lib/textes/profils-horaires";
import { cn } from "@/lib/utils";

const { champs } = TEXTES_PROFILS;
const CASE = "relative flex aspect-square min-h-11 cursor-pointer items-center justify-center rounded-md border border-bordure-champ has-[:checked]:ring-2 has-[:checked]:ring-primaire has-[:checked]:ring-offset-2 has-[:checked]:ring-offset-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primaire sm:min-h-0";

/**
 * Fond du code du profil dans le planning (11/12/2026, demande du responsable) : une couleur du
 * nuancier ou « Par défaut ». Le texte reste lisible (calculé, ou choisi dans Apparence).
 */
export function ChoixCouleurProfil({ couleur, erreur }: { couleur: string | null; erreur?: string }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-base font-semibold text-marine">{champs.couleur}</legend>
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
        <label className={cn(CASE, "bg-canevas text-texte-secondaire")} title={champs.aucuneCouleur}>
          <input type="radio" name="couleurFond" value="" defaultChecked={couleur === null} className="sr-only" />
          <Ban className="size-4" aria-hidden="true" />
          <span className="sr-only">{champs.aucuneCouleur}</span>
        </label>
        {NUANCIER_PLANNING.map((teinte) => (
          <label key={teinte} className={CASE} title={nomCouleur(teinte)} style={{ backgroundColor: teinte, color: texteLisible(teinte) }}>
            <input type="radio" name="couleurFond" value={teinte} defaultChecked={couleur === teinte} className="peer sr-only" />
            <Check className="hidden size-4 peer-checked:block" aria-hidden="true" />
            <span className="sr-only">{nomCouleur(teinte)}</span>
          </label>
        ))}
      </div>
      <MessageErreur message={erreur} />
    </fieldset>
  );
}
