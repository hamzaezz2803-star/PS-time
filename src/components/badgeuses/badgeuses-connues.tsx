"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Fingerprint, LoaderCircle, ShieldAlert, Unplug, UserPlus, Wifi } from "lucide-react";
import { changerAutorisation, envoyerEmployes } from "@/app/(connecte)/appareils/actions";
import { Bouton } from "@/components/ui/bouton";
import { Interrupteur } from "@/components/ui/interrupteur";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { Pastille } from "@/components/ui/pastille";
import { ACTUALISATION_BADGEUSES_MS, ACTUALISATION_ENVOI_BADGEUSE_MS } from "@/lib/constantes";
import { formaterDate, formaterHeure } from "@/lib/formats";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { BadgeuseConnue, EtatFormulaire } from "@/types";

const { connues: textes, liste, statuts } = TEXTES_APPAREILS;

const quand = (iso: string) => textes.quand(formaterDate(new Date(iso)), formaterHeure(new Date(iso)));

/** Badgeuses qui appellent le serveur (ADMS) : état, autorisation, dernier passage. */
export function BadgeusesConnues({ badgeuses }: { badgeuses: readonly BadgeuseConnue[] }) {
  const routeur = useRouter();
  const envoiEnCours = badgeuses.some((badgeuse) => (badgeuse.envoi?.enCours ?? 0) > 0);
  const periode = envoiEnCours ? ACTUALISATION_ENVOI_BADGEUSE_MS : ACTUALISATION_BADGEUSES_MS;
  useEffect(() => {
    const minuterie = setInterval(() => {
      if (document.visibilityState === "visible") routeur.refresh();
    }, periode);
    return () => clearInterval(minuterie);
  }, [routeur, periode]);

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

      {badgeuse.estAutorisee && <EnvoiEmployes badgeuse={badgeuse} />}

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

/** Envoi des employés (numéro et nom) à la badgeuse, avec son avancement. */
function EnvoiEmployes({ badgeuse }: { badgeuse: BadgeuseConnue }) {
  const [enCours, demarrer] = useTransition();
  const [retour, setRetour] = useState<EtatFormulaire>({});
  const { envoi } = badgeuse;
  const estOccupe = enCours || (envoi?.enCours ?? 0) > 0;

  const envoyer = () =>
    demarrer(async () => {
      try {
        setRetour(await envoyerEmployes(badgeuse.id));
      } catch {
        setRetour({ message: TEXTES_APPAREILS.messages.echec });
      }
    });

  return (
    <div className="flex flex-col gap-3 border-t border-bordure pt-4">
      <div className="flex flex-wrap items-center gap-3">
        <Bouton variante="contour" onClick={envoyer} disabled={estOccupe} className="w-full sm:w-auto">
          {estOccupe ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <UserPlus className="size-4" aria-hidden="true" />}
          {estOccupe ? textes.envoi.enCoursBouton : textes.envoi.bouton}
        </Bouton>
        {envoi && (
          <span className="text-sm tabular-nums text-texte" aria-live="polite">
            {textes.envoi.avancement(envoi.reussis, envoi.total)}
          </span>
        )}
      </div>
      {envoi && envoi.echecs.length > 0 && <MessageErreur message={textes.envoi.echecs(envoi.echecs)} />}
      <div aria-live="polite">
        {retour.succes && <MessageSucces message={retour.succes.message} />}
        <MessageErreur message={retour.message} />
      </div>
    </div>
  );
}
