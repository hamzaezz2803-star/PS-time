import { NIVEAUX_SIGNATURE } from "@/lib/constantes";
import { TEXTES_UTILISATEURS } from "@/lib/textes/utilisateurs";

const textes = TEXTES_UTILISATEURS.niveauxSignature;

/**
 * Niveaux de signature du compte (N+1 à N+10), cochés sur une ligne. Un responsable d'unité signe
 * l'étape N+k des employés en dessous de lui seulement s'il a ce niveau.
 */
export function ChoixNiveauxSignature({ initiaux }: { initiaux: readonly number[] }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-texte">{textes.legende}</legend>
      <div className="flex flex-wrap gap-2">
        {NIVEAUX_SIGNATURE.map((niveau) => (
          <label
            key={niveau}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-bordure bg-surface px-3 text-sm font-semibold text-texte transition-colors duration-150 has-checked:border-primaire has-checked:bg-ciel has-checked:text-primaire has-focus-visible:outline-2 has-focus-visible:outline-primaire lg:min-h-10"
          >
            <input type="checkbox" name="niveauxSignature" value={niveau} defaultChecked={initiaux.includes(niveau)} className="size-4 cursor-pointer accent-primaire" />
            {textes.niveau(niveau)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
