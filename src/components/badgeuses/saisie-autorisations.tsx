"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, LoaderCircle, Save, ScanLine } from "lucide-react";
import { enregistrerAutorisations } from "@/app/(connecte)/appareils/autorisations/actions";
import type { GroupeChoisissable } from "@/components/employes/choix-cible-employes";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { useEnvoi } from "@/components/liste/utiliser-envoi";
import { Bouton } from "@/components/ui/bouton";
import { ChampDate } from "@/components/ui/champ-date";
import { MessageErreur } from "@/components/ui/message-erreur";
import { CHEMIN_APPAREILS, FUSEAU_HORAIRE } from "@/lib/constantes";
import type { ElementArbre } from "@/lib/metier/arbre";
import { employesDeLaSelection, type SelectionCibles } from "@/lib/metier/ciblage";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";
import { TEXTES_CIBLES } from "@/lib/textes/cibles";
import { cn } from "@/lib/utils";
import type { BadgeuseChoisissable, EtatFormulaire } from "@/types";
import { ChoixQuiAutorisation, SELECTION_VIDE } from "./choix-qui-autorisation";

export type ChoixAutorisation = { badgeuses: BadgeuseChoisissable[]; employes: EmployeChoisissable[]; groupes: GroupeChoisissable[]; departements: ElementArbre[] };

/**
 * Saisie sur un seul écran : à gauche qui (unités, groupes, employés mêlés), à droite les badgeuses
 * et la période, en bas le résumé et l'enregistrement (demande du 16/12/2026 : moins de défilement).
 */
export function SaisieAutorisations({ choix, onTermine }: { choix: ChoixAutorisation; onTermine: (succes: NonNullable<EtatFormulaire["succes"]>) => void }) {
  const { etat, envoyer, enCours } = useEnvoi(enregistrerAutorisations, onTermine, textes.echec);
  const [selection, setSelection] = useState<SelectionCibles>(SELECTION_VIDE);
  const [badgeuses, setBadgeuses] = useState<ReadonlySet<string>>(() => new Set(choix.badgeuses.length === 1 ? [choix.badgeuses[0].id] : []));
  const [aujourdhui] = useState(() => jourDansFuseau(new Date(), FUSEAU_HORAIRE));
  const erreurs = etat.erreursChamps;
  const nombreEmployes = employesDeLaSelection(selection, choix.employes, choix.departements).length;

  return (
    <form onSubmit={envoyer} noValidate className="overflow-hidden rounded-xl border border-bordure bg-surface shadow-carte" aria-labelledby="titre-saisie">
      <h2 id="titre-saisie" className="border-b border-bordure px-4 py-3 text-base font-semibold text-marine sm:px-5">{textes.saisie}</h2>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-label={textes.qui} className="flex min-w-0 flex-col gap-2 p-4 sm:p-5">
          <h3 className="text-sm font-medium text-texte">{textes.qui}</h3>
          <ChoixQuiAutorisation choix={choix} selection={selection} onChanger={setSelection} />
          <MessageErreur message={erreurs?.cible} />
        </section>
        <div className="flex flex-col gap-5 border-t border-bordure bg-fond/60 p-4 sm:p-5 lg:border-s lg:border-t-0">
          <ChoixBadgeuses badgeuses={choix.badgeuses} selection={badgeuses} onChanger={setBadgeuses} erreur={erreurs?.badgeuses} />
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-sm font-medium text-texte">{textes.quand}</legend>
            <ChampDate nom="dateDebut" libelle={TEXTES_CIBLES.dateDebut} defaultValue={aujourdhui} required erreur={erreurs?.dateDebut} />
            <ChampDate nom="dateFin" libelle={TEXTES_CIBLES.dateFin} defaultValue="" erreur={erreurs?.dateFin} />
          </fieldset>
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-bordure bg-fond px-4 py-3 sm:flex-row sm:items-center sm:px-5">
        <p className="text-sm font-medium tabular-nums text-texte-secondaire" aria-live="polite">{textes.resume(nombreEmployes, badgeuses.size)}</p>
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

/** Badgeuses en cartes à cocher (nom, n° de série, ouverte ou réservée), avec « Tout cocher ». */
function ChoixBadgeuses({ badgeuses, selection, onChanger, erreur }: {
  badgeuses: BadgeuseChoisissable[];
  selection: ReadonlySet<string>;
  onChanger: (selection: ReadonlySet<string>) => void;
  erreur?: string;
}) {
  const toutes = badgeuses.length > 0 && badgeuses.every(({ id }) => selection.has(id));
  const basculer = (id: string) => {
    const suivantes = new Set(selection);
    if (suivantes.has(id)) suivantes.delete(id);
    else suivantes.add(id);
    onChanger(suivantes);
  };
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <legend className="text-sm font-medium text-texte">{textes.badgeuses}</legend>
        {badgeuses.length > 1 && (
          <button type="button" onClick={() => onChanger(new Set(toutes ? [] : badgeuses.map(({ id }) => id)))} className="min-h-9 rounded-md px-2 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire">
            {toutes ? textes.toutDecocher : textes.toutCocher}
          </button>
        )}
      </div>
      {badgeuses.length === 0 ? (
        <p className="rounded-lg border border-bordure bg-surface p-3 text-base text-texte-secondaire">
          {textes.aucuneBadgeuse}{" "}
          <Link href={CHEMIN_APPAREILS} className="font-semibold text-primaire underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primaire">{textes.versBadgeuses}</Link>
        </p>
      ) : (
        <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto">
          {badgeuses.map((badgeuse) => {
            const estCochee = selection.has(badgeuse.id);
            return (
              <li key={badgeuse.id}>
                <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-surface px-3 py-2 transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-primaire", estCochee ? "border-primaire bg-ciel/60" : "border-bordure hover:border-bordure-champ")}>
                  <input type="checkbox" name="badgeuses" value={badgeuse.id} checked={estCochee} onChange={() => basculer(badgeuse.id)} className="sr-only" />
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", estCochee ? "bg-primaire text-sur-couleur" : "bg-ciel text-primaire")} aria-hidden="true">
                    {estCochee ? <Check className="size-4" /> : <ScanLine className="size-4" />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex min-w-0 items-center justify-between gap-2">
                      <span className="truncate text-base font-semibold text-texte">{badgeuse.nom}</span>
                      <span title={badgeuse.estRestreinte ? textes.restreinte : textes.ouverte} className={cn("shrink-0 rounded px-1.5 py-0.5 text-xs font-medium", badgeuse.estRestreinte ? "bg-attention/10 text-attention" : "bg-canevas text-texte-secondaire")}>
                        {badgeuse.estRestreinte ? textes.restreinteCourt : textes.ouverteCourt}
                      </span>
                    </span>
                    <span className="truncate text-sm text-texte-secondaire" title={badgeuse.numeroSerie}>
                      {[TEXTES_APPAREILS.marques[badgeuse.marque], badgeuse.zone].filter(Boolean).join(" · ")}
                    </span>
                    <span className="truncate font-mono text-xs tabular-nums text-texte-secondaire" title={badgeuse.numeroSerie}>
                      {badgeuse.numeroSerie}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <MessageErreur message={erreur} />
    </fieldset>
  );
}
