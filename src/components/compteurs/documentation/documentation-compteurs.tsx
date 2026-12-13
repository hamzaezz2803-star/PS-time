import type { ReactNode } from "react";
import { TEXTES_DOCUMENTATION_COMPTEURS as textes } from "@/lib/textes/documentation-compteurs";
import type { CodeEvenementCompteur, Compteur } from "@/types";
import { Exemples } from "./exemples";
import { LangageAlgorithme, VariablesAlgorithme } from "./langage";
import { Definitions, ListeNumerotee, Section } from "./section";
import { Standards } from "./standards";

type Partie = { id: string; titre: string; contenu: ReactNode };

/** Documentation complète des compteurs : sommaire à gauche sur ordinateur, en tête sur téléphone. */
export function DocumentationCompteurs({ compteurs, evenements }: { compteurs: readonly Compteur[]; evenements: readonly CodeEvenementCompteur[] }) {
  const parties: Partie[] = [
    { id: "principe", titre: textes.principe.titre, contenu: <Definitions lignes={textes.principe.lignes} /> },
    { id: "client", titre: textes.client.titre, contenu: <ListeNumerotee lignes={textes.client.questions} /> },
    { id: "verifications", titre: textes.verifications.titre, contenu: <Definitions lignes={textes.verifications.lignes} /> },
    {
      id: "creation",
      titre: textes.creation.titre,
      contenu: (
        <>
          <ListeNumerotee lignes={textes.creation.etapes} />
          <Definitions lignes={textes.creation.champs} />
        </>
      ),
    },
    { id: "exemples", titre: textes.exemples.titre, contenu: <Exemples /> },
    { id: "algorithme", titre: textes.algorithme.titre, contenu: <LangageAlgorithme /> },
    { id: "variables", titre: textes.variables.titre, contenu: <VariablesAlgorithme evenements={evenements} /> },
    { id: "affectations", titre: textes.affectations.titre, contenu: <Definitions lignes={textes.affectations.lignes} /> },
    {
      id: "standards",
      titre: textes.standards.titre,
      contenu: (
        <>
          <Definitions lignes={textes.standards.lignes} />
          <Standards compteurs={compteurs} />
        </>
      ),
    },
    { id: "problemes", titre: textes.problemes.titre, contenu: <Definitions lignes={textes.problemes.lignes} /> },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <nav aria-label={textes.sommaire} className="lg:sticky lg:top-24 lg:self-start">
        <ol className="flex flex-col rounded-xl border border-bordure bg-surface p-2 shadow-carte">
          {parties.map(({ id, titre }) => (
            <li key={id}>
              <a href={`#${id}`} className="flex min-h-11 items-center rounded-md px-3 py-1.5 text-sm font-medium text-texte hover:bg-ciel hover:text-primaire focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9">
                {titre}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="flex min-w-0 flex-col gap-6">
        {parties.map(({ id, titre, contenu }) => (
          <Section key={id} id={id} titre={titre}>{contenu}</Section>
        ))}
      </div>
    </div>
  );
}
