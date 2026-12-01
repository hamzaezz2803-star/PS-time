"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Fingerprint, ShieldAlert, Unplug, Wifi } from "lucide-react";
import { changerAutorisation } from "@/app/(connecte)/appareils/actions";
import { Interrupteur } from "@/components/ui/interrupteur";
import { Pastille } from "@/components/ui/pastille";
import { ACTUALISATION_BADGEUSES_MS } from "@/lib/constantes";
import { formaterDate, formaterHeure } from "@/lib/formats";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { BadgeuseConnue } from "@/types";

const { connues: textes, liste, statuts } = TEXTES_APPAREILS;

const quand = (iso: string) => textes.quand(formaterDate(new Date(iso)), formaterHeure(new Date(iso)));

/** Badgeuses qui appellent le serveur (ADMS) : état, autorisation, dernier passage. */
export function BadgeusesConnues({ badgeuses }: { badgeuses: readonly BadgeuseConnue[] }) {
  const routeur = useRouter();
  useEffect(() => {
    const minuterie = setInterval(() => {
      if (document.visibilityState === "visible") routeur.refresh();
    }, ACTUALISATION_BADGEUSES_MS);
    return () => clearInterval(minuterie);
  }, [routeur]);

  if (badgeuses.length === 0) return null;
  return (
    <section aria-labelledby="titre-connues" className="flex flex-col gap-4">
      <h2 id="titre-connues" className="text-lg font-semibold text-marine">
        {textes.titre}
      </h2>
      <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {badgeuses.map((badgeuse) => (
          <CarteConnue key={badgeuse.id} badgeuse={badgeuse} />
        ))}
      </ul>
    </section>
  );
}

function CarteConnue({ badgeuse }: { badgeuse: BadgeuseConnue }) {
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-bordure bg-surface p-4 shadow-carte sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-ciel text-primaire">
            <Fingerprint className="size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-marine">{badgeuse.modele ?? liste.sansNom}</h3>
            <p className="font-mono text-sm tabular-nums text-texte-secondaire">{badgeuse.adresse}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!badgeuse.estAutorisee && (
            <Pastille ton="attention" Icone={ShieldAlert}>
              {textes.aAutoriser}
            </Pastille>
          )}
          <Pastille ton={badgeuse.estEnLigne ? "succes" : "erreur"} Icone={badgeuse.estEnLigne ? Wifi : Unplug}>
            {badgeuse.estEnLigne ? statuts.en_ligne : textes.horsLigne}
          </Pastille>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm min-[420px]:grid-cols-2">
        <Information libelle={liste.numeroSerie} valeur={badgeuse.numeroSerie} />
        <Information libelle={liste.version} valeur={badgeuse.version ?? liste.nonLu} />
        <Information libelle={textes.dernierAppel} valeur={quand(badgeuse.dernierContactLe)} />
        <Information libelle={textes.dernierPassage} valeur={badgeuse.dernierPassageLe ? quand(badgeuse.dernierPassageLe) : textes.aucunPassage} />
      </dl>

      {badgeuse.badgeInconnu && badgeuse.badgeInconnuLe && (
        <p className="flex items-start gap-2 rounded-md bg-attention/5 p-3 text-sm text-attention ring-1 ring-inset ring-attention/25">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {textes.badgeInconnu(badgeuse.badgeInconnu, quand(badgeuse.badgeInconnuLe))}
        </p>
      )}

      <div className="border-t border-bordure pt-3">
        <Interrupteur estActif={badgeuse.estAutorisee} basculer={(nouvelEtat) => changerAutorisation(badgeuse.id, nouvelEtat)} libelles={textes.autorisation} />
      </div>
    </li>
  );
}

function Information({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-texte-secondaire">{libelle}</dt>
      <dd className="break-words tabular-nums text-texte">{valeur}</dd>
    </div>
  );
}
