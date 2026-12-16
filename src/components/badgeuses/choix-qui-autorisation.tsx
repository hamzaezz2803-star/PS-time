"use client";

import { useState } from "react";
import { Building2, UserRound, UsersRound, X, type LucideIcon } from "lucide-react";
import type { GroupeChoisissable } from "@/components/employes/choix-cible-employes";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { ChampRecherche } from "@/components/ui/champ-recherche";
import { ListeOnglets } from "@/components/ui/onglets";
import { optionsArbre, type ElementArbre } from "@/lib/metier/arbre";
import { employesDeLaSelection, type ModeCible, type SelectionCibles } from "@/lib/metier/ciblage";
import { correspondARecherche } from "@/lib/metier/recherche";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";
import { cn } from "@/lib/utils";

type Choix = { employes: EmployeChoisissable[]; groupes: GroupeChoisissable[]; departements: ElementArbre[] };
type Ligne = { id: string; nom: string; detail: string };

export const SELECTION_VIDE: SelectionCibles = { departements: new Set(), groupes: new Set(), employes: new Set() };
const CLES = { departement: "departements", groupe: "groupes", personne: "employes" } as const satisfies Record<ModeCible, keyof SelectionCibles>;
const CHAMPS = { departements: "cible-departement", groupes: "cible-groupe", employes: "cible" } as const satisfies Record<keyof SelectionCibles, string>;
const ICONES: Record<keyof SelectionCibles, LucideIcon> = { departements: Building2, groupes: UsersRound, employes: UserRound };
const MODES: ModeCible[] = ["departement", "groupe", "personne"];
const vide = SELECTION_VIDE;

/** Lignes d'un onglet : unités indentées selon l'arbre, groupes, employés, avec leur nombre d'employés ou leur matricule. */
function lignesDe(mode: ModeCible, choix: Choix): Ligne[] {
  const effectif = (selection: SelectionCibles) => textes.membres(employesDeLaSelection(selection, choix.employes, choix.departements).length);
  if (mode === "departement") return optionsArbre(choix.departements).map(({ valeur, libelle }) => ({ id: valeur, nom: libelle, detail: effectif({ ...vide, departements: new Set([valeur]) }) }));
  if (mode === "groupe") return choix.groupes.map(({ id, nom }) => ({ id, nom, detail: effectif({ ...vide, groupes: new Set([id]) }) }));
  return choix.employes.map(({ id, nomComplet, matricule }) => ({ id, nom: nomComplet, detail: matricule }));
}

/**
 * « Qui peut pointer ? » : unités, groupes et employés cochés ensemble, dans trois onglets avec
 * recherche ; la sélection s'affiche en étiquettes retirables. Champs envoyés : voir `lireCiblesMelangees`.
 */
export function ChoixQuiAutorisation({ choix, selection, onChanger }: { choix: Choix; selection: SelectionCibles; onChanger: (selection: SelectionCibles) => void }) {
  const [mode, setMode] = useState<ModeCible>("departement");
  const [recherche, setRecherche] = useState("");
  const cle = CLES[mode];
  const lignes = lignesDe(mode, choix);
  const visibles = lignes.filter((ligne) => correspondARecherche(`${ligne.nom} ${ligne.detail}`, recherche));
  const cochees = selection[cle];
  const tousCoches = visibles.length > 0 && visibles.every(({ id }) => cochees.has(id));

  const remplacer = (cleChangee: keyof SelectionCibles, ids: Set<string>) => onChanger({ ...selection, [cleChangee]: ids });
  const basculer = (id: string) => {
    const suivants = new Set(cochees);
    if (suivants.has(id)) suivants.delete(id);
    else suivants.add(id);
    remplacer(cle, suivants);
  };
  const basculerVisibles = () => {
    const suivants = new Set(cochees);
    for (const { id } of visibles) {
      if (tousCoches) suivants.delete(id);
      else suivants.add(id);
    }
    remplacer(cle, suivants);
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <ListeOnglets
        base="qui"
        libelle={textes.qui}
        actif={mode}
        onChanger={(id) => {
          setMode(id as ModeCible);
          setRecherche("");
        }}
        onglets={MODES.map((onglet) => ({ id: onglet, libelle: textes.ongletAvecNombre(textes.onglets[onglet], selection[CLES[onglet]].size) }))}
      />
      <div className="flex items-center gap-2">
        <ChampRecherche id="qui-recherche" libelle={textes.rechercher[mode]} valeur={recherche} onChange={setRecherche} className="min-w-0 flex-1" />
        {visibles.length > 0 && (
          <button type="button" onClick={basculerVisibles} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-10">
            {tousCoches ? textes.toutDecocher : textes.toutCocher}
          </button>
        )}
      </div>
      {visibles.length === 0 ? (
        <p className="rounded-lg border border-dashed border-bordure-champ px-4 py-6 text-center text-base text-texte-secondaire">{lignes.length === 0 ? textes.aucunElement[mode] : textes.aucunResultat}</p>
      ) : (
        <ul aria-label={textes.onglets[mode]} className="max-h-64 divide-y divide-bordure overflow-y-auto rounded-lg border border-bordure">
          {visibles.map((ligne) => (
            <li key={ligne.id}>
              <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1.5 transition-colors duration-150 hover:bg-fond", cochees.has(ligne.id) && "bg-ciel/60")}>
                <input type="checkbox" checked={cochees.has(ligne.id)} onChange={() => basculer(ligne.id)} className="size-4 shrink-0 cursor-pointer accent-primaire" />
                <span className="min-w-0 flex-1 truncate whitespace-pre text-base text-texte">{ligne.nom}</span>
                <span className="shrink-0 text-sm tabular-nums text-texte-secondaire">{ligne.detail}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <Etiquettes choix={choix} selection={selection} onChanger={onChanger} />
    </div>
  );
}

/** Sélection en cours, en étiquettes avec une croix pour retirer, et les champs envoyés au serveur. */
function Etiquettes({ choix, selection, onChanger }: { choix: Choix; selection: SelectionCibles; onChanger: (selection: SelectionCibles) => void }) {
  const noms: Record<keyof SelectionCibles, Map<string, string>> = {
    departements: new Map(choix.departements.map(({ id, nom }) => [id, nom])),
    groupes: new Map(choix.groupes.map(({ id, nom }) => [id, nom])),
    employes: new Map(choix.employes.map(({ id, nomComplet }) => [id, nomComplet])),
  };
  const elements = (Object.keys(CHAMPS) as (keyof SelectionCibles)[]).flatMap((cle) => [...selection[cle]].map((id) => ({ cle, id, nom: noms[cle].get(id) ?? "" })));
  const retirer = (cle: keyof SelectionCibles, id: string) => {
    const suivants = new Set(selection[cle]);
    suivants.delete(id);
    onChanger({ ...selection, [cle]: suivants });
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-fond p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-texte">{textes.selection}</span>
        {elements.length > 0 && (
          <button type="button" onClick={() => onChanger(SELECTION_VIDE)} className="min-h-9 rounded-md px-2 text-sm font-semibold text-erreur hover:bg-erreur/5 focus-visible:outline-2 focus-visible:outline-primaire">
            {textes.toutDeselectionner}
          </button>
        )}
      </div>
      {elements.length === 0 ? (
        <p className="text-sm text-texte-secondaire">{textes.rienDeSelectionne}</p>
      ) : (
        <ul className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
          {elements.map(({ cle, id, nom }) => {
            const Icone = ICONES[cle];
            return (
              <li key={`${cle}-${id}`} className="flex items-center gap-1.5 rounded-md border border-bordure bg-surface py-0.5 ps-2 text-sm text-texte">
                <Icone className="size-3.5 shrink-0 text-primaire" aria-hidden="true" />
                {nom}
                <input type="hidden" name={CHAMPS[cle]} value={id} />
                <button type="button" onClick={() => retirer(cle, id)} aria-label={textes.retirer(nom)} className="flex size-7 items-center justify-center rounded text-texte-secondaire hover:bg-erreur/10 hover:text-erreur focus-visible:outline-2 focus-visible:outline-primaire">
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
