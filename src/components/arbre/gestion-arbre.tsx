"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Pencil, Plus, Power, RotateCcw, SearchX, Trash2 } from "lucide-react";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { ChampRecherche } from "@/components/ui/champ-recherche";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageSucces } from "@/components/ui/message-succes";
import { filtrerArbre, idsAvecEnfants, totalAvecDescendants, type Comparateur, type ElementArbre } from "@/lib/metier/arbre";
import { correspondARecherche } from "@/lib/metier/recherche";
import { TEXTES_LISTE } from "@/lib/textes/liste";
import { cn } from "@/lib/utils";
import type { EtatFormulaire } from "@/types";
import { ArbreHierarchique, type IconesArbre, type TextesArbre } from "./arbre-hierarchique";
import type { OptionParent } from "./champ-parent";
import { PanneauArbre } from "./panneau-arbre";
import { SuppressionElement, type TextesSuppression } from "./suppression-element";
import { useGestionArbre } from "./use-gestion-arbre";

type Succes = NonNullable<EtatFormulaire["succes"]>;

export type TextesGestionArbre = TextesArbre &
  TextesSuppression & {
    titre: string;
    total: (nombre: number) => string;
    nouveau: string;
    toutDeplier: string;
    toutReplier: string;
    titreCreation: string;
    titreModification: (nom: string) => string;
    titreSuppression: string;
    modifier: (nom: string) => string;
    supprimer: (nom: string) => string;
    /** Présent : chaque ligne propose d'ajouter un élément en dessous. */
    ajouterSous?: (nom: string) => string;
    desactiver?: (nom: string) => string;
    reactiver?: (nom: string) => string;
    fermer: string;
  };

type ActionArbre = (etat: EtatFormulaire, formulaire: FormData) => Promise<EtatFormulaire>;
type TextesEtat = TextesSuppression & { titre: string };

/** Écran où un élément se désactive avant de pouvoir être supprimé (ex. unités de l'organisation). */
type GestionEtat = { textesDesactiver: TextesEtat; textesReactiver: TextesEtat; desactiver: ActionArbre; reactiver: ActionArbre };

/** Ce que reçoit le formulaire propre à chaque écran (département, poste...). */
export type ProprietesFormulaireArbre<T> = {
  element?: T;
  /** Création sous cet élément (null : tout en haut). */
  parentId: string | null;
  optionsParent: OptionParent[];
  onTermine: (succes: Succes) => void;
  onAnnuler: () => void;
};

type Fenetre = { type: "creation"; parentId: string | null } | { type: "modification" | "suppression" | "etat"; id: string };

/**
 * Écran en arbre (départements, postes) : liste sur toute la largeur avec « Nouveau » en haut,
 * puis création, modification et suppression dans une fenêtre.
 */
export function GestionArbre<T extends ElementArbre & { estActif?: boolean }>({
  elements,
  comparer,
  textes,
  icones,
  nombresEmployes,
  cumulerSousElements = false,
  detail,
  texteRecherche = (element) => element.nom,
  rendreFormulaire,
  actionSupprimer,
  etat,
}: {
  elements: T[];
  comparer?: Comparateur<T>;
  textes: TextesGestionArbre;
  icones: IconesArbre;
  /** Nombre d'employés par identifiant d'élément (absent = 0). */
  nombresEmployes: Record<string, number>;
  /** Vrai : un parent affiche aussi les employés de ses descendants (départements). */
  cumulerSousElements?: boolean;
  detail?: (element: T) => ReactNode;
  /** Texte dans lequel cherche le champ de recherche (par défaut le nom). */
  texteRecherche?: (element: T) => string;
  rendreFormulaire: (proprietes: ProprietesFormulaireArbre<T>) => ReactNode;
  actionSupprimer: ActionArbre;
  /** Présent : un élément actif se désactive ; désactivé, il se réactive ou se supprime. */
  etat?: GestionEtat;
}) {
  const gestion = useGestionArbre(elements, comparer);
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const [recherche, setRecherche] = useState("");
  const estEnRecherche = recherche.trim() !== "";
  // En recherche : seulement les éléments trouvés et leurs parents, tout déplié.
  const arbreAffiche = useMemo(
    () => (estEnRecherche ? filtrerArbre(gestion.arbre, (element) => correspondARecherche(texteRecherche(element), recherche)) : gestion.arbre),
    [estEnRecherche, gestion.arbre, recherche, texteRecherche],
  );

  const ouvrir = (nouvelle: Fenetre) => {
    // La sélection détermine les parents proposés (jamais l'élément ni ses descendants).
    gestion.selectionner(nouvelle.type === "creation" ? null : nouvelle.id);
    setFenetre(nouvelle);
  };
  const fermer = () => setFenetre(null);
  const estDesactive = (element?: T) => element?.estActif === false;
  const terminer = (succes: Succes) => {
    gestion.terminer(succes);
    fermer();
  };

  const boutonAjouter = (element: T) =>
    textes.ajouterSous &&
    !estDesactive(element) && (
      <BoutonIcone libelle={textes.ajouterSous(element.nom)} Icone={Plus} onClick={() => ouvrir({ type: "creation", parentId: element.id })} />
    );
  /** Désactiver ou réactiver, puis supprimer (seulement un élément désactivé quand l'écran gère l'état). */
  const boutonsEtat = (element: T) => (
    <>
      {etat && textes.desactiver && textes.reactiver && (
        <BoutonIcone
          libelle={(estDesactive(element) ? textes.reactiver : textes.desactiver)(element.nom)}
          Icone={estDesactive(element) ? RotateCcw : Power}
          onClick={() => ouvrir({ type: "etat", id: element.id })}
        />
      )}
      {(!etat || estDesactive(element)) && (
        <BoutonIcone libelle={textes.supprimer(element.nom)} Icone={Trash2} onClick={() => ouvrir({ type: "suppression", id: element.id })} estDanger />
      )}
    </>
  );

  const cible = fenetre && fenetre.type !== "creation" ? elements.find((element) => element.id === fenetre.id) : undefined;
  const titreFenetre =
    fenetre?.type === "creation"
      ? textes.titreCreation
      : fenetre?.type === "suppression"
        ? textes.titreSuppression
        : fenetre?.type === "etat"
          ? (estDesactive(cible) ? etat?.textesReactiver.titre : etat?.textesDesactiver.titre) ?? ""
          : cible
            ? textes.titreModification(cible.nom)
            : "";

  return (
    <div className="flex flex-col gap-4">
      {!fenetre && <MessageSucces message={gestion.messageSucces} />}
      <PanneauArbre
        titre={textes.titre}
        total={textes.total(elements.length)}
        textes={textes}
        onToutDeplier={gestion.toutDeplier}
        onToutReplier={gestion.toutReplier}
        onNouveau={() => ouvrir({ type: "creation", parentId: null })}
        recherche={
          elements.length > 0 && (
            <ChampRecherche id="recherche-arbre" libelle={TEXTES_LISTE.rechercher} valeur={recherche} onChange={setRecherche} className="sm:max-w-sm" />
          )
        }
      >
        {estEnRecherche && arbreAffiche.length === 0 ? (
          <p className="flex flex-col items-center gap-3 px-6 py-12 text-center text-base font-semibold text-texte">
            <span className="flex size-12 items-center justify-center rounded-xl bg-ciel text-primaire">
              <SearchX className="size-6" aria-hidden="true" />
            </span>
            {TEXTES_LISTE.aucunResultat(recherche.trim())}
          </p>
        ) : (
        <ArbreHierarchique
          noeuds={arbreAffiche}
          idSelectionne={gestion.idSelectionne}
          idsOuverts={estEnRecherche ? idsAvecEnfants(arbreAffiche) : gestion.idsOuverts}
          onBasculer={gestion.basculer}
          onSelectionner={(id) => ouvrir({ type: "modification", id })}
          textes={textes}
          icones={icones}
          nombreEmployes={(element) =>
            cumulerSousElements
              ? totalAvecDescendants(elements, element.id, nombresEmployes)
              : (nombresEmployes[element.id] ?? 0)
          }
          detail={detail}
          nomEntierMobile={etat !== undefined}
          actions={(element) => (
            // Avec trois actions, la place manque sur téléphone : elles sont dans la fenêtre ouverte en touchant le nom.
            <div className={cn("flex shrink-0 items-center", etat && "hidden sm:flex")}>
              {boutonAjouter(element)}
              <BoutonIcone libelle={textes.modifier(element.nom)} Icone={Pencil} onClick={() => ouvrir({ type: "modification", id: element.id })} />
              {boutonsEtat(element)}
            </div>
          )}
        />
        )}
      </PanneauArbre>

      <FenetreModale ouverte={fenetre !== null} onFermer={fermer} titre={titreFenetre} libelleFermer={textes.fermer}>
        {fenetre?.type === "creation" &&
          rendreFormulaire({ parentId: fenetre.parentId, optionsParent: gestion.optionsParent, onTermine: terminer, onAnnuler: fermer })}
        {fenetre?.type === "modification" && cible && etat && (
          <div className="flex shrink-0 justify-end gap-1 border-b border-bordure px-5 py-1 sm:hidden">
            {boutonAjouter(cible)}
            {boutonsEtat(cible)}
          </div>
        )}
        {fenetre?.type === "modification" && cible &&
          rendreFormulaire({ element: cible, parentId: cible.parentId, optionsParent: gestion.optionsParent, onTermine: terminer, onAnnuler: fermer })}
        {fenetre?.type === "suppression" && cible && (
          <SuppressionElement id={cible.id} nom={cible.nom} action={actionSupprimer} textes={textes} onTermine={terminer} onAnnuler={fermer} />
        )}
        {fenetre?.type === "etat" && cible && etat && (
          <SuppressionElement
            id={cible.id}
            nom={cible.nom}
            action={estDesactive(cible) ? etat.reactiver : etat.desactiver}
            textes={estDesactive(cible) ? etat.textesReactiver : etat.textesDesactiver}
            Icone={estDesactive(cible) ? RotateCcw : Power}
            onTermine={terminer}
            onAnnuler={fermer}
          />
        )}
      </FenetreModale>
    </div>
  );
}
