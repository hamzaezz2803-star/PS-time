"use client";

import { Eye, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { cn } from "@/lib/utils";
import type { ColonneListe } from "./gestion-liste";

type TextesTableau = { actions: string; modifier: (nom: string) => string; supprimer: (nom: string) => string; consulter?: (nom: string) => string };

/** Boutons en bout de ligne : consulter ou modifier, supprimer. */
function Actions<T extends { id: string; nom: string }>({ element, textes, onModifier, onSupprimer, estEnLectureSeule, peutSupprimer }: {
  element: T;
  textes: TextesTableau;
  onModifier: (id: string) => void;
  onSupprimer?: (id: string) => void;
  estEnLectureSeule?: (element: T) => boolean;
  peutSupprimer?: (element: T) => boolean;
}) {
  const estFixe = estEnLectureSeule?.(element) ?? false;
  return (
    // Toujours visibles au clavier et sur mobile ; plus discrètes sur ordinateur hors survol.
    <div className="flex items-center justify-end gap-0.5 transition-opacity duration-150 lg:opacity-60 lg:group-hover/ligne:opacity-100 lg:group-focus-within/ligne:opacity-100">
      {estFixe ? (
        <BoutonIcone libelle={(textes.consulter ?? textes.modifier)(element.nom)} Icone={Eye} onClick={() => onModifier(element.id)} />
      ) : (
        <BoutonIcone libelle={textes.modifier(element.nom)} Icone={Pencil} onClick={() => onModifier(element.id)} />
      )}
      {onSupprimer && !estFixe && (peutSupprimer?.(element) ?? true) && <BoutonIcone libelle={textes.supprimer(element.nom)} Icone={Trash2} onClick={() => onSupprimer(element.id)} estDanger />}
    </div>
  );
}

/**
 * Tableau d'une liste simple : la première colonne ouvre la modification, actions en bout de ligne.
 * Avec `variantes`, chaque élément occupe une ligne par variante ; les colonnes communes et les
 * actions s'étendent sur toutes ses lignes.
 */
export function TableauListe<T extends { id: string; nom: string }>({
  elements,
  colonnes,
  icone: Icone,
  idEnEvidence,
  textes,
  onModifier,
  onSupprimer,
  estEnLectureSeule,
  peutSupprimer,
  variantes,
}: {
  elements: T[];
  colonnes: ColonneListe<T>[];
  icone: LucideIcon;
  idEnEvidence: string | null;
  textes: TextesTableau;
  onModifier: (id: string) => void;
  /** Absent : pas de suppression (ex. élément qu'on désactive au lieu de le supprimer). */
  onSupprimer?: (id: string) => void;
  /** Élément fixe (ex. compteur standard) : il se consulte, ne se modifie ni ne se supprime. */
  estEnLectureSeule?: (element: T) => boolean;
  /** Faux : élément modifiable, mais sans bouton de suppression. */
  peutSupprimer?: (element: T) => boolean;
  variantes?: readonly string[];
}) {
  const lignes: (string | null)[] = variantes && variantes.length > 0 ? [...variantes] : [null];
  const hauteur = lignes.length;
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-bordure bg-fond/70 text-texte-secondaire">
          <tr>
            {colonnes.map((colonne) => (
              <th key={colonne.titre} scope="col" className={cn("px-5 py-3 font-semibold", colonne.estSecondaire && "hidden md:table-cell")}>
                {colonne.titre}
              </th>
            ))}
            <th scope="col" className="px-5 py-3 text-right font-semibold">
              <span className="sr-only">{textes.actions}</span>
            </th>
          </tr>
        </thead>
        {elements.map((element) => (
          // Un <tbody> par élément : ses lignes se survolent et se séparent ensemble.
          <tbody
            key={element.id}
            className={cn(
              "group/ligne border-b border-bordure text-texte transition-colors duration-150 last:border-b-0 hover:bg-fond",
              element.id === idEnEvidence && "bg-ciel/50 hover:bg-ciel/70",
            )}
          >
            {lignes.map((variante, rang) => (
              <tr key={variante ?? "ligne"} className={cn(rang > 0 && "border-t border-dashed border-bordure")}>
                {colonnes.map((colonne, index) => {
                  if (colonne.estCommune && rang > 0) return null;
                  const classe = cn("px-5", hauteur > 1 ? "py-1.5" : "py-2.5", colonne.estSecondaire && "hidden md:table-cell", colonne.estCommune && hauteur > 1 && "align-middle");
                  return (
                    <td key={colonne.titre} rowSpan={colonne.estCommune ? hauteur : undefined} className={classe}>
                      {index === 0 ? (
                        <button
                          type="button"
                          onClick={() => onModifier(element.id)}
                          className="flex min-h-11 items-center gap-3 rounded-md text-start text-base font-medium text-texte hover:text-primaire focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire lg:min-h-10"
                        >
                          {rang === 0 ? (
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-ciel text-primaire">
                              <Icone className="size-4" aria-hidden="true" />
                            </span>
                          ) : (
                            <span className="size-8 shrink-0" aria-hidden="true" />
                          )}
                          {colonne.rendu(element, variante)}
                        </button>
                      ) : (
                        colonne.rendu(element, variante)
                      )}
                    </td>
                  );
                })}
                {rang === 0 && (
                  <td rowSpan={hauteur} className="px-3 py-1.5 align-middle">
                    <Actions element={element} textes={textes} onModifier={onModifier} onSupprimer={onSupprimer} estEnLectureSeule={estEnLectureSeule} peutSupprimer={peutSupprimer} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
