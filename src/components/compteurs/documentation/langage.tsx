import { VARIABLES_COMPTEURS } from "@/lib/metier/compteurs/variables";
import { TEXTES_DOCUMENTATION_COMPTEURS } from "@/lib/textes/documentation-compteurs";
import { AIDE_FONCTIONS, AIDE_INSTRUCTIONS, AIDE_OPERATEURS } from "@/lib/textes/formules";
import { TEXTES_VARIABLES } from "@/lib/textes/variables-compteurs";
import type { CodeEvenementCompteur } from "@/types";
import { Definitions, SousTitre } from "./section";

const { algorithme, plages, variables } = TEXTES_DOCUMENTATION_COMPTEURS;

const enDefinitions = (aide: readonly { syntaxe: string; description: string }[]) => aide.map(({ syntaxe, description }) => ({ terme: syntaxe, texte: description }));

/** Règles d'écriture, instructions, fonctions et opérateurs : mêmes textes que l'aide de l'éditeur. */
export function LangageAlgorithme() {
  return (
    <>
      <Definitions lignes={algorithme.regles} />
      <SousTitre>{algorithme.instructions}</SousTitre>
      <Definitions estCode lignes={enDefinitions(AIDE_INSTRUCTIONS)} />
      <SousTitre>{algorithme.fonctions}</SousTitre>
      <Definitions estCode lignes={enDefinitions(AIDE_FONCTIONS)} />
      <SousTitre>{plages.titre}</SousTitre>
      <Definitions estCode lignes={plages.lignes} />
      <SousTitre>{algorithme.operateurs}</SousTitre>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border border-bordure px-3.5 py-2.5 sm:grid-cols-3">
        {AIDE_OPERATEURS.map(({ symbole, description }) => (
          <li key={symbole} className="flex items-baseline text-base text-texte">
            <code className="w-12 shrink-0 font-mono text-sm text-primaire">{symbole}</code>
            {description}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Toutes les variables, puis celles des événements avec les codes de l'installation. */
export function VariablesAlgorithme({ evenements }: { evenements: readonly CodeEvenementCompteur[] }) {
  return (
    <>
      <Definitions estCode lignes={VARIABLES_COMPTEURS.map(({ nom }) => ({ terme: nom, precision: TEXTES_VARIABLES[nom].libelle, texte: TEXTES_VARIABLES[nom].regle }))} />
      <SousTitre>{variables.evenements}</SousTitre>
      <Definitions estCode lignes={variables.lignes} />
      <SousTitre>{variables.codesPresents}</SousTitre>
      {evenements.length === 0 ? (
        <p className="text-base text-texte-secondaire">{variables.aucunCode}</p>
      ) : (
        <ul className="grid gap-x-4 gap-y-1.5 rounded-lg border border-bordure px-3.5 py-2.5 sm:grid-cols-2">
          {evenements.map(({ code, nom, estSoumisDroits }) => (
            <li key={code} className="flex items-baseline text-base text-texte">
              <code className="w-12 shrink-0 font-mono text-sm text-primaire">{code}</code>
              <span>
                {nom}
                {estSoumisDroits && <span className="text-sm text-texte-secondaire"> ({variables.soumisDroits})</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
