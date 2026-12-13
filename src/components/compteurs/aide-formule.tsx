"use client";

import { useState } from "react";
import { ListeOnglets, PanneauOnglet } from "@/components/ui/onglets";
import { VARIABLES_COMPTEURS } from "@/lib/metier/compteurs/variables";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import { AIDE_FONCTIONS, AIDE_INSTRUCTIONS, AIDE_OPERATEURS, MODELES_ALGORITHME } from "@/lib/textes/formules";
import { TEXTES_VARIABLES } from "@/lib/textes/variables-compteurs";
import { VariablesEvenements } from "./aide-variables-evenements";

const textes = TEXTES_COMPTEURS.aide;
const BASE = "aide-formule";
const BOUTON = "flex w-full flex-col items-start gap-0.5 rounded-md px-2.5 py-2 text-start transition-colors duration-150 hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire";

/**
 * Aide de l'éditeur : modèles d'algorithme, instructions, variables et fonctions. Un clic insère
 * l'élément au curseur ; un modèle remplace le calcul. `ongletInitial` : modèles à la création.
 */
export function AideFormule({ onInserer, onChoisirModele, ongletInitial }: { onInserer: (texte: string) => void; onChoisirModele: (texte: string) => void; ongletInitial: "modeles" | "variables" }) {
  const [onglet, setOnglet] = useState<string>(ongletInitial);
  const onglets = [
    { id: "modeles", libelle: textes.modeles },
    { id: "instructions", libelle: textes.instructions },
    { id: "variables", libelle: textes.variables },
    { id: "fonctions", libelle: textes.fonctions },
  ];

  return (
    <section aria-label={textes.titre} className="flex min-h-0 flex-col rounded-lg border border-bordure bg-fond/60 p-2">
      <ListeOnglets base={BASE} onglets={onglets} actif={onglet} onChanger={setOnglet} libelle={textes.titre} />
      <div className="max-h-80 overflow-y-auto lg:max-h-[26rem]">
        <PanneauOnglet base={BASE} id="modeles" actif={onglet}>
          <ul className="-mt-3 flex flex-col">
            {MODELES_ALGORITHME.map((modele) => (
              <li key={modele.nom}>
                <button type="button" onClick={() => onChoisirModele(modele.texte)} aria-label={textes.utiliserModele(modele.nom)} className={BOUTON}>
                  <span className="text-sm font-medium text-marine">{modele.nom}</span>
                  <code className="w-full whitespace-pre-wrap break-words font-mono text-sm text-texte-secondaire">{modele.texte.split("\n").slice(1).join("\n")}</code>
                </button>
              </li>
            ))}
          </ul>
        </PanneauOnglet>
        <PanneauOnglet base={BASE} id="variables" actif={onglet}>
          <ul className="-mt-3 flex flex-col">
            {VARIABLES_COMPTEURS.map((variable) => (
              <li key={variable.nom}>
                <button type="button" onClick={() => onInserer(variable.nom)} aria-label={textes.inserer(variable.nom)} className={BOUTON}>
                  <span className="font-mono text-sm text-primaire">{variable.nom}</span>
                  <span className="text-sm text-texte">{TEXTES_VARIABLES[variable.nom].libelle}</span>
                  <span className="text-sm text-texte-secondaire">{TEXTES_VARIABLES[variable.nom].regle}</span>
                </button>
              </li>
            ))}
          </ul>
          <VariablesEvenements onInserer={onInserer} />
        </PanneauOnglet>
        <PanneauOnglet base={BASE} id="fonctions" actif={onglet}>
          <ul className="-mt-3 flex flex-col">
            {AIDE_FONCTIONS.map((fonction) => (
              <li key={fonction.nom}>
                <button type="button" onClick={() => onInserer(fonction.insertion)} aria-label={textes.inserer(fonction.nom)} className={BOUTON}>
                  <span className="font-mono text-sm text-marine">{fonction.syntaxe}</span>
                  <span className="text-sm text-texte-secondaire">{fonction.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </PanneauOnglet>
        <PanneauOnglet base={BASE} id="instructions" actif={onglet}>
          <ul className="-mt-3 flex flex-col">
            {AIDE_INSTRUCTIONS.map((instruction) => (
              <li key={instruction.nom}>
                <button type="button" onClick={() => onInserer(instruction.insertion)} aria-label={textes.inserer(instruction.nom)} className={BOUTON}>
                  <span className="font-mono text-sm text-attention">{instruction.syntaxe}</span>
                  <span className="text-sm text-texte-secondaire">{instruction.description}</span>
                </button>
              </li>
            ))}
          </ul>
          <ul aria-label={textes.operateurs} className="mt-1 grid grid-cols-2 gap-1 border-t border-bordure pt-1">
            {AIDE_OPERATEURS.map((operateur) => (
              <li key={operateur.symbole}>
                <button type="button" onClick={() => onInserer(` ${operateur.symbole} `)} aria-label={textes.inserer(operateur.symbole)} className={BOUTON}>
                  <span className="font-mono text-sm text-texte">{operateur.symbole}</span>
                  <span className="text-sm text-texte-secondaire">{operateur.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </PanneauOnglet>
      </div>
    </section>
  );
}
