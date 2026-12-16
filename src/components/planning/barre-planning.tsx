"use client";

import { useMemo } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { ChoixEmployeUnique, CHAMP_CHOIX } from "@/components/employes/choix-employe-unique";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { Etiquette } from "@/components/ui/etiquette";
import { CIBLES_PLANNING, VUES_PLANNING } from "@/lib/constantes";
import { formaterJour } from "@/lib/formats";
import { aplatirArbre, construireArbre, type ElementArbre } from "@/lib/metier/arbre";
import { ajouterJours } from "@/lib/metier/compteurs/periodes";
import { bornesDuMois, lundiDe, moisVoisin } from "@/lib/metier/planning-consultation";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";
import { useNavigationPlanning } from "./navigation-planning";

const textes = TEXTES_PLANNING.selection;

/** Boutons à bascule (un seul enfoncé). */
function Bascule<V extends string>({ libelle, options, libelles, valeur, onChoisir }: { libelle: string; options: readonly V[]; libelles: Record<V, string>; valeur: V; onChoisir: (valeur: V) => void }) {
  return (
    <div role="group" aria-label={libelle} className="inline-flex w-fit max-w-full flex-wrap rounded-lg border border-bordure-champ bg-fond p-0.5">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={valeur === option}
          onClick={() => onChoisir(option)}
          className={cn(
            "min-h-11 rounded-md px-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primaire sm:px-4 lg:min-h-9",
            valeur === option ? "bg-surface text-marine shadow-carte" : "text-texte-secondaire hover:text-marine",
          )}
        >
          {libelles[option]}
        </button>
      ))}
    </div>
  );
}

/** Semaine ou mois affichés « Du ... au ... » (16/12/2026, demande du responsable), ou année, avec précédent, suivant et retour à la période en cours. */
function ChoixPeriode({ aujourdhui }: { aujourdhui: string }) {
  const { selection, naviguer } = useNavigationPlanning();
  const { vue, semaine, mois, annee } = selection;
  const periodes = {
    hebdomadaire: { libelle: textes.duAu(formaterJour(semaine), formaterJour(ajouterJours(semaine, 6))), decaler: (pas: number) => ({ semaine: ajouterJours(semaine, 7 * pas) }), actuelle: { semaine: lundiDe(aujourdhui) } },
    mensuel: { libelle: textes.duAu(formaterJour(bornesDuMois(mois).debut), formaterJour(bornesDuMois(mois).fin)), decaler: (pas: number) => ({ mois: moisVoisin(mois, pas) }), actuelle: { mois: aujourdhui.slice(0, 7) } },
    annuel: { libelle: String(annee), decaler: (pas: number) => ({ annee: annee + pas }), actuelle: { annee: Number(aujourdhui.slice(0, 4)) } },
  };
  const { libelle, decaler, actuelle } = periodes[vue];
  const estActuelle = Object.entries(actuelle).every(([cle, valeur]) => selection[cle as "semaine" | "mois" | "annee"] === valeur);

  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={textes.periode}>
      <BoutonIcone libelle={textes.precedent[vue]} Icone={ChevronLeft} onClick={() => naviguer(decaler(-1))} />
      <p className="min-w-40 text-center text-base font-semibold text-marine tabular-nums first-letter:uppercase" aria-live="polite">{libelle}</p>
      <BoutonIcone libelle={textes.suivant[vue]} Icone={ChevronRight} onClick={() => naviguer(decaler(1))} />
      <button
        type="button"
        onClick={() => naviguer(actuelle)}
        disabled={estActuelle}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-10"
      >
        <CalendarDays className="size-4" aria-hidden="true" />
        {textes.actuelle[vue]}
      </button>
    </div>
  );
}

function ChoixListe({ id, libelle, invite, valeur, options, onChoisir }: { id: string; libelle: string; invite: string; valeur: string | null; options: readonly { id: string; nom: string }[]; onChoisir: (id: string | null) => void }) {
  return (
    <div className="flex max-w-md flex-col gap-2">
      <Etiquette htmlFor={id}>{libelle}</Etiquette>
      <select id={id} value={valeur ?? ""} onChange={(evenement) => onChoisir(evenement.target.value || null)} className={CHAMP_CHOIX}>
        <option value="">{invite}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>{option.nom}</option>
        ))}
      </select>
    </div>
  );
}

/** Choix de l'employé, du département ou du groupe, de l'affichage et de la période : deux lignes sur grand écran. */
export function BarrePlanning({ employes, departements, groupes, aujourdhui }: { employes: EmployeChoisissable[]; departements: ElementArbre[]; groupes: { id: string; nom: string }[]; aujourdhui: string }) {
  const { selection, naviguer } = useNavigationPlanning();
  // Sous-départements décalés sous leur parent.
  const optionsDepartements = useMemo(() => aplatirArbre(construireArbre(departements)).map(({ id, nom, profondeur }) => ({ id, nom: " ".repeat(profondeur * 4) + nom })), [departements]);
  // L'année d'une équipe serait illisible : elle reste celle d'un employé.
  const vues = selection.par === "employe" ? VUES_PLANNING : VUES_PLANNING.filter((vue) => vue !== "annuel");
  return (
    <section aria-label={textes.libelle} className="flex flex-col gap-3 rounded-xl border border-bordure bg-surface p-3 shadow-carte sm:px-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Bascule
          libelle={textes.par}
          options={CIBLES_PLANNING}
          libelles={textes.cibles}
          valeur={selection.par}
          onChoisir={(par) => naviguer({ par, vue: par !== "employe" && selection.vue === "annuel" ? "mensuel" : selection.vue })}
        />
        <Bascule libelle={textes.vue} options={vues} libelles={textes.vues} valeur={selection.vue} onChoisir={(vue) => naviguer({ vue })} />
        <div className="xl:ms-auto">
          <ChoixPeriode aujourdhui={aujourdhui} />
        </div>
      </div>
      {selection.par === "employe" && <ChoixEmployeUnique employes={employes} departements={departements} employeId={selection.employe} onChoisir={(employe) => naviguer({ employe })} textes={textes} />}
      {selection.par === "departement" && <ChoixListe id="choix-departement" libelle={textes.departement} invite={textes.choisirDepartement} valeur={selection.departement} options={optionsDepartements} onChoisir={(departement) => naviguer({ departement })} />}
      {selection.par === "groupe" && <ChoixListe id="choix-groupe" libelle={textes.groupe} invite={textes.choisirGroupe} valeur={selection.groupe} options={groupes} onChoisir={(groupe) => naviguer({ groupe })} />}
    </section>
  );
}
