"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Fingerprint } from "lucide-react";
import { changerAutorisation, effacerCommandes, envoyerEmployes, relireBadgeuse } from "@/app/(connecte)/appareils/actions";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { ACTUALISATION_BADGEUSES_MS, ACTUALISATION_ENVOI_BADGEUSE_MS } from "@/lib/constantes";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { BadgeuseConnue, EtatFormulaire } from "@/types";
import { BarreBadgeuses, type ActionBadgeuses } from "./barre-badgeuses";
import { FormulaireAdresseIp } from "./formulaire-adresse-ip";
import { LigneBadgeuse, quand } from "./ligne-badgeuse";
import { SuppressionBadgeuses } from "./suppression-badgeuses";

const { connues: textes, messages } = TEXTES_APPAREILS;
const ALIGNES_A_DROITE: readonly string[] = ["personnes", "empreintes", "badges"];

type Fenetre = { type: "adresse"; badgeuse: BadgeuseConnue } | { type: "suppression"; ids: string[] };

/** Badgeuses qui appellent le serveur (ADMS) : une ligne chacune, actions sur la sélection. */
export function TableauBadgeuses({ badgeuses }: { badgeuses: readonly BadgeuseConnue[] }) {
  const [choisies, setChoisies] = useState<ReadonlySet<string>>(new Set());
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const [retour, setRetour] = useState<EtatFormulaire>({});
  const [enCours, demarrer] = useTransition();
  useActualisation(badgeuses.some((badgeuse) => badgeuse.commandesEnAttente > 0));

  // Une badgeuse supprimée sort de la sélection.
  const selection = badgeuses.filter((badgeuse) => choisies.has(badgeuse.id));
  const ids = selection.map((badgeuse) => badgeuse.id);
  const toutes = badgeuses.length > 0 && selection.length === badgeuses.length;

  const basculer = (id: string) =>
    setChoisies((actuelles) => {
      const suivantes = new Set(actuelles);
      if (!suivantes.delete(id)) suivantes.add(id);
      return suivantes;
    });

  const agir = (action: ActionBadgeuses) => {
    if (action === "supprimer") return setFenetre({ type: "suppression", ids });
    demarrer(async () => {
      try {
        setRetour(action === "effacer" ? await effacerCommandes(ids) : await pourChacune(ids, ACTIONS_UNITAIRES[action]));
      } catch {
        setRetour({ message: messages.echec });
      }
    });
  };

  const terminer = (message: string) => {
    setFenetre(null);
    setRetour({ succes: { message, idSelectionne: null } });
  };

  return (
    <section aria-labelledby="titre-connues" className="overflow-hidden rounded-xl border border-bordure bg-surface shadow-carte">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-bordure px-4 py-3.5 sm:px-5">
        <Fingerprint className="size-5 shrink-0 text-primaire" aria-hidden="true" />
        <h2 id="titre-connues" className="text-base font-semibold text-marine">
          {textes.titre}
        </h2>
        <span className="rounded-md bg-ciel px-2 py-0.5 text-sm font-medium tabular-nums text-marine">{textes.total(badgeuses.length)}</span>
      </div>

      {badgeuses.length === 0 ? (
        <p className="px-6 py-10 text-center text-base font-semibold text-texte">{textes.vide}</p>
      ) : (
        <>
          <BarreBadgeuses selection={selection} estOccupe={enCours} onAction={agir} />
          <div aria-live="polite" className="px-4 sm:px-5 [&:not(:empty)]:py-3">
            {retour.succes && <MessageSucces message={retour.succes.message} />}
            {retour.message && <MessageErreur message={retour.message} />}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="border-y border-bordure bg-fond text-texte-secondaire">
                <tr>
                  <th scope="col" className="w-11 ps-2">
                    <CaseLigne libelle={textes.toutChoisir} estCochee={toutes} surChangement={() => setChoisies(toutes ? new Set() : new Set(badgeuses.map(({ id }) => id)))} />
                  </th>
                  {Object.entries(textes.colonnes).map(([cle, titre]) => (
                    <th key={cle} scope="col" className={`whitespace-nowrap px-2.5 py-2.5 font-semibold ${ALIGNES_A_DROITE.includes(cle) ? "text-end" : "text-start"} ${cle === "actions" ? "md:sticky md:end-0 bg-fond" : ""}`}>
                      {cle === "actions" ? <span className="sr-only">{titre}</span> : titre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-bordure">
                {badgeuses.map((badgeuse) => (
                  <LigneBadgeuse
                    key={badgeuse.id}
                    badgeuse={badgeuse}
                    caseACocher={(nom) => <CaseLigne libelle={textes.choisir(nom)} estCochee={choisies.has(badgeuse.id)} surChangement={() => basculer(badgeuse.id)} />}
                    estChoisie={choisies.has(badgeuse.id)}
                    onModifier={() => setFenetre({ type: "adresse", badgeuse })}
                    onSupprimer={() => setFenetre({ type: "suppression", ids: [badgeuse.id] })}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Alertes badgeuses={badgeuses} />
        </>
      )}

      <FenetreModale
        ouverte={fenetre !== null}
        onFermer={() => setFenetre(null)}
        titre={fenetre?.type === "suppression" ? textes.suppression.titre : textes.adresse.titre}
        libelleFermer={textes.fermer}
      >
        {fenetre?.type === "adresse" && <FormulaireAdresseIp badgeuse={fenetre.badgeuse} onTermine={terminer} onAnnuler={() => setFenetre(null)} />}
        {fenetre?.type === "suppression" && <SuppressionBadgeuses ids={fenetre.ids} onTermine={terminer} onAnnuler={() => setFenetre(null)} />}
      </FenetreModale>
    </section>
  );
}

const ACTIONS_UNITAIRES = {
  autoriser: (id: string) => changerAutorisation(id, true),
  retirer: (id: string) => changerAutorisation(id, false),
  envoyer: envoyerEmployes,
  relire: relireBadgeuse,
};

/** Une badgeuse après l'autre ; s'arrête à la première erreur. */
async function pourChacune(ids: readonly string[], action: (id: string) => Promise<EtatFormulaire>): Promise<EtatFormulaire> {
  let resultat: EtatFormulaire = {};
  for (const id of ids) {
    resultat = await action(id);
    if (!resultat.succes) break;
  }
  return resultat;
}

/** Relit la page, plus souvent tant que des commandes attendent. */
function useActualisation(commandesEnAttente: boolean) {
  const routeur = useRouter();
  const periode = commandesEnAttente ? ACTUALISATION_ENVOI_BADGEUSE_MS : ACTUALISATION_BADGEUSES_MS;
  useEffect(() => {
    const minuterie = setInterval(() => {
      if (document.visibilityState === "visible") routeur.refresh();
    }, periode);
    return () => clearInterval(minuterie);
  }, [routeur, periode]);
}

function CaseLigne({ libelle, estCochee, surChangement }: { libelle: string; estCochee: boolean; surChangement: () => void }) {
  return (
    <label className="flex size-11 cursor-pointer items-center justify-center">
      <span className="sr-only">{libelle}</span>
      <input type="checkbox" checked={estCochee} onChange={surChangement} className="size-5 cursor-pointer rounded accent-primaire focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire" />
    </label>
  );
}

/** Badges inconnus et employés non envoyés, sous le tableau. */
function Alertes({ badgeuses }: { badgeuses: readonly BadgeuseConnue[] }) {
  const alertes = badgeuses.flatMap(({ id, badgeInconnu, badgeInconnuLe, envoi }) => [
    ...(badgeInconnu && badgeInconnuLe ? [{ cle: `${id} badge`, texte: textes.badgeInconnu(badgeInconnu, quand(badgeInconnuLe)) }] : []),
    ...(envoi && envoi.echecs.length > 0 ? [{ cle: `${id} envoi`, texte: textes.envoi.echecs(envoi.echecs) }] : []),
  ]);
  if (alertes.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2 border-t border-bordure p-4 sm:px-5">
      {alertes.map(({ cle, texte }) => (
        <li key={cle} className="flex items-start gap-2 rounded-md bg-attention/5 p-3 text-sm text-attention ring-1 ring-inset ring-attention/25">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {texte}
        </li>
      ))}
    </ul>
  );
}
