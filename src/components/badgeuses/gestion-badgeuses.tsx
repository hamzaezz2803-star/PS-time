"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, Radar, SearchX } from "lucide-react";
import { rechercherBadgeusesDuReseau } from "@/app/(connecte)/appareils/actions";
import { Bouton } from "@/components/ui/bouton";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { formaterHeure } from "@/lib/formats";
import type { ElementArbre } from "@/lib/metier/arbre";
import { fusionnerBadgeuse, trierBadgeuses, type EtatBadgeuse } from "@/lib/metier/badgeuses/etat";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { BadgeuseConnue } from "@/types";
import { CarteBadgeuse } from "./carte-badgeuse";
import { ExempleBadgeuse } from "./exemple-badgeuse";
import { TableauBadgeuses } from "./tableau-badgeuses";

const textes = TEXTES_APPAREILS;

/** Titre et recherche, badgeuses reliées, puis celles trouvées sur le réseau (rien n'est enregistré). */
export function GestionBadgeuses({ rechercheImpossible, connues, departements }: { rechercheImpossible: boolean; connues: readonly BadgeuseConnue[]; departements: ElementArbre[] }) {
  const [trouvees, setBadgeuses] = useState<EtatBadgeuse[]>([]);
  const [derniere, setDerniere] = useState<Date | null>(null);
  const [erreur, setErreur] = useState<string>();
  const [enCours, demarrer] = useTransition();

  // Déjà dans le tableau et muettes sur le port 4370 : elles ne sont pas répétées.
  const adressesConnues = connues.map(({ adresse }) => adresse);
  const badgeuses = trouvees.filter((badgeuse) => badgeuse.statut !== "muette" || !adressesConnues.includes(badgeuse.adresse));

  const rechercher = () => {
    setErreur(undefined);
    demarrer(async () => {
      try {
        const resultat = await rechercherBadgeusesDuReseau();
        if (!resultat.ok) return setErreur(resultat.erreur);
        setBadgeuses(resultat.donnees.badgeuses);
        setDerniere(new Date());
      } catch {
        setErreur(textes.recherche.echec);
      }
    });
  };

  const mettreAJour = (etat: EtatBadgeuse) => setBadgeuses((actuelles) => trierBadgeuses(fusionnerBadgeuse(actuelles, etat)));

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <EnTetePage titre={textes.titrePage} />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <p className="text-sm tabular-nums text-texte-secondaire" aria-live="polite">
            {enCours ? textes.recherche.enCours : derniere && `${textes.recherche.resultat(trouvees.length)} ${textes.recherche.derniere(formaterHeure(derniere))}`}
          </p>
          <Bouton onClick={rechercher} disabled={enCours || rechercheImpossible}>
            {enCours ? <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Radar className="size-5" aria-hidden="true" />}
            {textes.recherche.bouton}
          </Bouton>
        </div>
      </div>
      <MessageErreur message={rechercheImpossible ? textes.recherche.impossible : erreur} className="rounded-lg border border-erreur/30 bg-erreur/5 p-3 text-base" />

      {connues.length > 0 && <TableauBadgeuses badgeuses={connues} departements={departements} />}

      {badgeuses.length > 0 && (
        <section aria-labelledby="titre-detectees" className="flex flex-col gap-4">
          <h2 id="titre-detectees" className="text-lg font-semibold text-marine">
            {textes.liste.titre}
          </h2>
          <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2" aria-busy={enCours}>
            {badgeuses.map((badgeuse) => (
              <CarteBadgeuse key={badgeuse.adresse} badgeuse={badgeuse} surMiseAJour={mettreAJour} />
            ))}
          </ul>
        </section>
      )}
      {connues.length === 0 && badgeuses.length === 0 && <AucuneBadgeuse enCours={enCours} apresRecherche={derniere !== null} />}
    </>
  );
}

function AucuneBadgeuse({ enCours, apresRecherche }: { enCours: boolean; apresRecherche: boolean }) {
  if (enCours) return <EtatRecherche />;
  return (
    <>
      <EtatVide apresRecherche={apresRecherche} />
      <ExempleBadgeuse />
    </>
  );
}

function EtatRecherche() {
  return (
    <div role="status" className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-bordure-champ bg-surface px-6 py-12 text-center">
      <LoaderCircle className="size-8 animate-spin text-primaire motion-reduce:animate-none" aria-hidden="true" />
      <p className="text-base font-semibold text-marine">{textes.recherche.enCours}</p>
      <p className="max-w-prose text-sm text-texte-secondaire">{textes.recherche.enCoursDetail}</p>
    </div>
  );
}

function EtatVide({ apresRecherche }: { apresRecherche: boolean }) {
  const Icone = apresRecherche ? SearchX : Radar;
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-bordure-champ bg-surface px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-lg bg-ciel text-primaire">
        <Icone className="size-6" aria-hidden="true" />
      </span>
      <p className="text-lg font-semibold text-marine">{apresRecherche ? textes.vide.apres : textes.vide.avant}</p>
      {apresRecherche ? (
        <ul className="flex max-w-prose flex-col gap-2 text-start text-sm text-texte-secondaire">
          {textes.vide.conseils.map((conseil) => (
            <li key={conseil} className="list-inside list-disc">
              {conseil}
            </li>
          ))}
        </ul>
      ) : (
        <p className="max-w-prose text-sm text-texte-secondaire">{textes.vide.avantDetail}</p>
      )}
    </div>
  );
}
