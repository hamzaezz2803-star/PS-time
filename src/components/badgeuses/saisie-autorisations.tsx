"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, LoaderCircle, Save, UserRound, UsersRound } from "lucide-react";
import { enregistrerAutorisations } from "@/app/(connecte)/appareils/autorisations/actions";
import type { GroupeChoisissable } from "@/components/employes/choix-cible-employes";
import { ChoixEmployes, type EmployeChoisissable } from "@/components/employes/choix-employes";
import { PeriodeCible } from "@/components/employes/periode-cible";
import { useEnvoi } from "@/components/liste/utiliser-envoi";
import { Bouton } from "@/components/ui/bouton";
import { ChampSelection } from "@/components/ui/champ-selection";
import { ChoixCartes, type OptionCarte } from "@/components/ui/choix-cartes";
import { ListeACocher } from "@/components/ui/liste-a-cocher";
import { MessageErreur } from "@/components/ui/message-erreur";
import { CHEMIN_APPAREILS } from "@/lib/constantes";
import { initiales } from "@/lib/formats";
import { optionsArbre, type ElementArbre } from "@/lib/metier/arbre";
import { employesVises, type ModeCible } from "@/lib/metier/ciblage";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";
import { TEXTES_CIBLES } from "@/lib/textes/cibles";
import type { BadgeuseChoisissable, EtatFormulaire } from "@/types";

export type ChoixAutorisation = { badgeuses: BadgeuseChoisissable[]; employes: EmployeChoisissable[]; groupes: GroupeChoisissable[]; departements: ElementArbre[] };

const MODES: OptionCarte<ModeCible>[] = [
  { valeur: "departement", libelle: TEXTES_CIBLES.modes.departement, Icone: Building2 },
  { valeur: "groupe", libelle: TEXTES_CIBLES.modes.groupe, Icone: UsersRound },
  { valeur: "personne", libelle: TEXTES_CIBLES.modes.personne, Icone: UserRound },
];
const HAUTEUR_LISTE = "max-h-72";

/** Qui (département, groupe ou employés cochés) et quand en haut ; employés à gauche, badgeuses à droite. */
export function SaisieAutorisations({ choix, onTermine }: { choix: ChoixAutorisation; onTermine: (succes: NonNullable<EtatFormulaire["succes"]>) => void }) {
  const { etat, envoyer, enCours } = useEnvoi(enregistrerAutorisations, onTermine, textes.echec);
  const [mode, setMode] = useState<ModeCible>("departement");
  const [cible, setCible] = useState("");
  const [badgeuses, setBadgeuses] = useState<ReadonlySet<string>>(new Set());
  const erreurs = etat.erreursChamps;
  const changerMode = (nouveau: ModeCible) => {
    setMode(nouveau);
    setCible("");
  };

  return (
    <form onSubmit={envoyer} noValidate className="rounded-xl border border-bordure bg-surface shadow-carte" aria-labelledby="titre-saisie">
      <h2 id="titre-saisie" className="border-b border-bordure px-4 py-3.5 text-base font-semibold text-marine sm:px-5">
        {textes.saisie}
      </h2>
      <div className="grid gap-5 border-b border-bordure bg-fond/60 p-4 sm:p-5 lg:grid-cols-2">
        <ChoixCartes nom="mode-cible" legende={TEXTES_CIBLES.modeSelection} options={MODES} valeur={mode} onChanger={changerMode} classeGrille="grid-cols-1 sm:grid-cols-3" />
        <PeriodeCible erreurs={erreurs} />
      </div>
      <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-2">
        <section aria-label={textes.employes} className="flex min-w-0 flex-col gap-2">
          {mode === "personne" ? (
            <ChoixEmployes employes={choix.employes} departements={choix.departements} nomChamp="cible" selectionInitiale={[]} textes={TEXTES_CIBLES} />
          ) : (
            <EmployesDeLaCible mode={mode} cible={cible} onChanger={setCible} choix={choix} />
          )}
          <MessageErreur message={erreurs?.cible} />
        </section>
        <section aria-label={textes.badgeuses} className="flex min-w-0 flex-col gap-2">
          {choix.badgeuses.length > 0 ? (
            <ListeACocher nomChamp="badgeuses" libelle={textes.badgeuses} elements={choix.badgeuses} selection={badgeuses} onChanger={setBadgeuses} classeListe={HAUTEUR_LISTE} />
          ) : (
            <p className="rounded-lg border border-bordure bg-fond p-4 text-base text-texte-secondaire">
              {textes.aucuneBadgeuse}{" "}
              <Link href={CHEMIN_APPAREILS} className="font-semibold text-primaire underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primaire">
                {textes.versBadgeuses}
              </Link>
            </p>
          )}
          <MessageErreur message={erreurs?.badgeuses} />
        </section>
      </div>
      <div className="flex flex-col gap-3 border-t border-bordure bg-fond px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
        <div role="alert" className="flex-1">
          <MessageErreur message={etat.message} />
        </div>
        <Bouton type="submit" disabled={enCours || choix.badgeuses.length === 0}>
          {enCours ? <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Save className="size-5" aria-hidden="true" />}
          {enCours ? textes.enregistrementEnCours : textes.enregistrer}
        </Bouton>
      </div>
    </form>
  );
}

/** Choix d'un groupe ou d'un département, puis les employés qu'il contient aujourd'hui. */
function EmployesDeLaCible({ mode, cible, onChanger, choix }: { mode: "groupe" | "departement"; cible: string; onChanger: (id: string) => void; choix: ChoixAutorisation }) {
  const options = mode === "groupe" ? choix.groupes.map((groupe) => ({ valeur: groupe.id, libelle: groupe.nom })) : optionsArbre(choix.departements);
  const vises = employesVises(mode, cible, choix.employes, choix.departements);
  if (mode === "groupe" && options.length === 0) return <p className="rounded-lg border border-bordure bg-fond p-4 text-base text-texte-secondaire">{TEXTES_CIBLES.aucunGroupe}</p>;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-texte">{textes.employes}</h3>
        <span className="rounded-md bg-ciel px-2 py-0.5 text-sm font-medium tabular-nums text-marine" aria-live="polite">
          {textes.concernes(vises.length)}
        </span>
      </div>
      <ChampSelection
        nom={`${mode}-cible`}
        libelle={mode === "groupe" ? TEXTES_CIBLES.groupe : TEXTES_CIBLES.departement}
        options={options}
        optionVide={mode === "groupe" ? TEXTES_CIBLES.choisirGroupe : TEXTES_CIBLES.choisirDepartement}
        value={cible}
        onChange={(evenement) => onChanger(evenement.target.value)}
      />
      {cible === "" || vises.length === 0 ? (
        <p className="rounded-lg border border-dashed border-bordure-champ px-4 py-8 text-center text-base text-texte-secondaire">{cible === "" ? textes.choisirCible[mode] : TEXTES_CIBLES.employesConcernes(0)}</p>
      ) : (
        <ul tabIndex={0} aria-label={textes.employes} className={`${HAUTEUR_LISTE} divide-y divide-bordure overflow-y-auto rounded-lg border border-bordure bg-surface focus-visible:outline-2 focus-visible:outline-primaire`}>
          {vises.map((employe) => (
            <li key={employe.id} className="flex min-h-11 items-center gap-3 px-3 py-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-canevas text-sm font-semibold text-texte-secondaire" aria-hidden="true">
                {initiales(employe.nomComplet)}
              </span>
              <span className="min-w-0 flex-1 truncate text-base font-medium text-texte">{employe.nomComplet}</span>
              <span className="shrink-0 font-mono text-sm tabular-nums text-texte-secondaire">{employe.matricule}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
