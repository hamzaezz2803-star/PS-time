"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, UserCheck, X } from "lucide-react";
import { choisirRemplacant, retirerRemplacement } from "@/app/(connecte)/presence/validation-demandes/actions";
import { useFormulaireListe, valeurSaisie } from "@/components/liste/utiliser-formulaire-liste";
import { Bouton } from "@/components/ui/bouton";
import { ChampDate } from "@/components/ui/champ-date";
import { ChampSelection, type OptionSelection } from "@/components/ui/champ-selection";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_REMPLACEMENTS as textes } from "@/lib/textes/remplacements";
import type { Remplacement } from "@/types";

/** « Mon remplaçant » : qui signe à ma place quand je suis absent, et pendant quels jours. */
export function MonRemplacant({ remplacements, comptes, jeRemplace }: { remplacements: Remplacement[]; comptes: OptionSelection[]; jeRemplace: string[] }) {
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [numero, setNumero] = useState(0);
  const [enRetrait, demarrer] = useTransition();
  const [etat, action, enCours] = useFormulaireListe(choisirRemplacant, (succes) => {
    setMessage({ ok: true, texte: succes.message });
    // Formulaire remis à zéro après une réussite.
    setNumero((precedent) => precedent + 1);
  });
  const [aujourdhui] = useState(() => jourDansFuseau(new Date(), FUSEAU_HORAIRE));
  const erreurs = etat.erreursChamps;
  const valeur = (nom: string, initiale: string) => (etat.succes ? initiale : valeurSaisie(etat, nom, initiale));

  const retirer = (id: string) =>
    demarrer(async () => {
      const resultat = await retirerRemplacement(id);
      setMessage({ ok: resultat.ok, texte: resultat.message });
    });

  return (
    <section aria-labelledby="titre-remplacant" className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte sm:p-5 lg:self-start">
      <h2 id="titre-remplacant" className="text-base font-semibold text-marine">{textes.titre}</h2>
      {message && (message.ok ? <MessageSucces message={message.texte} /> : <MessageErreur message={message.texte} />)}
      {jeRemplace.length > 0 && (
        <p className="flex items-start gap-2 rounded-lg bg-ciel p-3 text-sm text-texte">
          <UserCheck className="mt-0.5 size-4 shrink-0 text-primaire" aria-hidden="true" />
          {textes.jeRemplace(jeRemplace)}
        </p>
      )}
      {remplacements.length > 0 && (
        <ul className="divide-y divide-bordure rounded-lg border border-bordure">
          {remplacements.map(({ id, nom, debut, fin }) => (
            <li key={id} className="flex items-center gap-2 py-1 pl-3 pr-1">
              <span className="min-w-0 flex-1 py-1">
                <span className="block break-words text-base font-medium text-texte">{nom}</span>
                <span className="block text-sm text-texte-secondaire">{textes.periode(debut, fin)}</span>
              </span>
              <button type="button" disabled={enRetrait} onClick={() => retirer(id)} aria-label={textes.retirer(nom)} title={textes.retirer(nom)} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-texte-secondaire transition-colors duration-150 hover:bg-fond hover:text-erreur disabled:opacity-50">
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {comptes.length === 0 ? (
        <p className="text-base text-texte-secondaire">{textes.aucunCompte}</p>
      ) : (
        <form action={action} noValidate>
          <div key={`${numero}-${etat.numeroReponse}`} className="flex flex-col gap-4">
            <ChampSelection nom="remplacantId" libelle={textes.champs.remplacant} options={comptes} optionVide={textes.choisir} defaultValue={valeur("remplacantId", "")} erreur={erreurs?.remplacantId} required />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <ChampDate nom="du" libelle={textes.champs.du} required min={aujourdhui} defaultValue={valeur("du", aujourdhui)} erreur={erreurs?.du} />
              <ChampDate nom="au" libelle={textes.champs.au} required min={aujourdhui} defaultValue={valeur("au", aujourdhui)} erreur={erreurs?.au} />
            </div>
            <MessageErreur message={etat.message} />
            <Bouton type="submit" variante="contour" disabled={enCours}>
              {enCours && <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
              {enCours ? textes.enregistrementEnCours : textes.enregistrer}
            </Bouton>
          </div>
        </form>
      )}
    </section>
  );
}
