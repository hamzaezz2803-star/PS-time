"use client";

import { useState, type ReactNode } from "react";
import { Clock, LoaderCircle, Trash2 } from "lucide-react";
import { creerAbsences, modifierAbsence, supprimerAbsence } from "@/app/(connecte)/exceptions/absences/actions";
import { SuppressionElement } from "@/components/arbre/suppression-element";
import { useFormulaireListe } from "@/components/liste/utiliser-formulaire-liste";
import { Bouton } from "@/components/ui/bouton";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { ChampSelection } from "@/components/ui/champ-selection";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageErreur } from "@/components/ui/message-erreur";
import { dureeCourte, minutesAEffectuer, minutesEnHeures } from "@/lib/metier/evenements";
import { Pastille } from "@/components/ui/pastille";
import { TEXTES_ABSENCES as textes } from "@/lib/textes/absences";
import type { EvenementDuJour, EvenementSaisissable } from "@/types";

/** Présent seulement si le compte a la page Saisie des événements. */
/** `dureePrevueMinutes` : durée prévue du planning ce jour-là (null sans horaire), pour « À effectuer ». */
export type CorrectionEvenements = { employeId: string; matricule: string; date: string; saisissables: EvenementSaisissable[]; dureePrevueMinutes: number | null };

type Duree = keyof typeof textes.carteDurees;
const DUREES = Object.keys(textes.carteDurees) as Duree[];

const dureeDe = (evenement: EvenementDuJour): Duree => (evenement.estDemiJournee ? "demi_journee" : evenement.debutMinutes !== null ? "heures" : "journees");
const dureeParDefaut = (evenement: EvenementSaisissable | undefined): Duree => (evenement?.estSaisiEnHeures ? "heures" : evenement?.estDemiJourneeParDefaut ? "demi_journee" : "journees");
const heuresDe = (evenement: EvenementDuJour) => minutesEnHeures((evenement.finMinutes ?? 0) - (evenement.debutMinutes ?? 0));

/** Journée, ½ journée ou heures : boutons radio côte à côte. */
function ChoixDuree({ durees, valeur, onChanger }: { durees: Duree[]; valeur: Duree; onChanger: (duree: Duree) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-texte">{textes.duree}</legend>
      <div className="flex flex-wrap gap-x-4">
        {durees.map((duree) => (
          <label key={duree} className="flex min-h-11 cursor-pointer items-center gap-2 text-base text-texte lg:min-h-10">
            <input type="radio" name="duree" value={duree} checked={valeur === duree} onChange={() => onChanger(duree)} className="size-4 accent-primaire" />
            {textes.carteDurees[duree]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** « À effectuer : 8h » selon le type de journée ; annoncé quand il change. Rien tant que les heures saisies ne sont pas valables. */
function AEffectuer({ minutes }: { minutes: number | null }) {
  return (
    <span aria-live="polite" className="min-h-7">
      {minutes !== null && (
        <Pastille ton="neutre" Icone={Clock}>
          {textes.aEffectuer(dureeCourte(minutes))}
        </Pastille>
      )}
    </span>
  );
}

function SuppressionEvenement({ evenement, onTermine }: { evenement: EvenementDuJour; onTermine: (message: string) => void }) {
  const [estOuverte, setEstOuverte] = useState(false);
  const fermer = () => setEstOuverte(false);
  return (
    <>
      <BoutonIcone libelle={textes.supprimerDuJour(evenement.nom)} Icone={Trash2} onClick={() => setEstOuverte(true)} estDanger />
      <FenetreModale ouverte={estOuverte} onFermer={fermer} titre={textes.titreSuppression} libelleFermer={textes.fermer}>
        {estOuverte && (
          <SuppressionElement
            id={evenement.id}
            nom={evenement.nom}
            action={supprimerAbsence}
            textes={{ ...textes, confirmerSuppression: textes.confirmerSuppressionDuJour }}
            onTermine={(succes) => {
              fermer();
              onTermine(succes.message);
            }}
            onAnnuler={fermer}
          />
        )}
      </FenetreModale>
    </>
  );
}

/**
 * Une ligne de la carte « Événement du jour » : événement (code et libellé), durée, nombre
 * d'heures, puis Enregistrer. Sans `evenement` : ajout. Le serveur revérifie tout.
 */
export function LigneEvenementJour({
  evenement,
  correction,
  statut,
  onTermine,
  onAnnuler,
}: {
  evenement?: EvenementDuJour;
  correction: CorrectionEvenements;
  statut?: ReactNode;
  onTermine: (message: string) => void;
  onAnnuler?: () => void;
}) {
  const { employeId, date, saisissables } = correction;
  const [etat, action, enCours] = useFormulaireListe(evenement ? modifierAbsence : creerAbsences, (succes) => onTermine(succes.message));
  const [evenementId, setEvenementId] = useState(evenement?.evenementId ?? "");
  const [duree, setDuree] = useState<Duree>(evenement ? dureeDe(evenement) : "journees");
  const [heures, setHeures] = useState(evenement && dureeDe(evenement) === "heures" ? heuresDe(evenement) : "");
  const choisi = saisissables.find(({ id }) => id === evenementId);
  const durees = choisi && !choisi.estSaisiEnHeures ? DUREES.filter((valeur) => valeur !== "heures") : DUREES;
  const erreurs = etat.erreursChamps;
  // Une ligne par événement : identifiants de champs propres à chacune.
  const cle = evenement?.id ?? "nouveau";
  // Employé, jour et heures viennent de la page : leurs erreurs (chevauchement, solde) s'affichent sous la ligne.
  const erreurLigne = etat.message ?? erreurs?.employeIds ?? erreurs?.du ?? erreurs?.au ?? erreurs?.jour ?? erreurs?.de ?? erreurs?.remarque;

  const choisirEvenement = (id: string) => {
    const suivant = saisissables.find((saisissable) => saisissable.id === id);
    setEvenementId(id);
    setDuree(dureeParDefaut(suivant));
    setHeures(suivant?.dureeMinutes ? minutesEnHeures(suivant.dureeMinutes) : "");
  };

  return (
    <form action={action} noValidate className="flex flex-col gap-2">
      {evenement ? <input type="hidden" name="id" value={evenement.id} /> : <input type="hidden" name="employes" value={employeId} />}
      {["du", "au", "jour"].map((champ) => (
        <input key={champ} type="hidden" name={champ} value={date} />
      ))}
      <input type="hidden" name="remarque" value={evenement?.remarque ?? ""} />
      {/* Recréé à chaque réponse : React vide le formulaire après l'envoi, l'état garde la saisie. */}
      <div key={etat.numeroReponse} className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-5">
        <div className="min-w-0 lg:w-72">
          <ChampSelection
            nom={`evenementId-${cle}`}
            nomEnvoi="evenementId"
            libelle={textes.evenement}
            options={saisissables.map(({ id, code, nom }) => ({ valeur: id, libelle: `${code} · ${nom}` }))}
            optionVide={textes.choisirEvenement}
            value={evenementId}
            onChange={(champ) => choisirEvenement(champ.target.value)}
            erreur={erreurs?.evenementId}
            required
          />
        </div>
        <div className="flex flex-col gap-1">
          <ChoixDuree durees={durees} valeur={duree} onChanger={setDuree} />
          <AEffectuer minutes={minutesAEffectuer(duree, correction.dureePrevueMinutes, heures)} />
        </div>
        {duree === "heures" && (
          <div className="w-36">
            <ChampFormulaire
              nom={`nombreHeures-${cle}`}
              nomEnvoi="nombreHeures"
              libelle={textes.nombreHeures}
              inputMode="decimal"
              autoComplete="off"
              required
              value={heures}
              onChange={(champ) => setHeures(champ.target.value)}
              erreur={erreurs?.nombreHeures}
              className="tabular-nums"
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 lg:ms-auto lg:mt-7 lg:flex-nowrap">
          {statut}
          <Bouton type="submit" variante="contour" disabled={enCours}>
            {enCours && <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {enCours ? textes.enregistrementEnCours : textes.enregistrer}
          </Bouton>
          {onAnnuler && (
            <Bouton variante="fantome" onClick={onAnnuler}>
              {textes.annuler}
            </Bouton>
          )}
          {evenement && <SuppressionEvenement evenement={evenement} onTermine={onTermine} />}
        </div>
      </div>
      <div role="alert">
        <MessageErreur message={erreurLigne} />
      </div>
    </form>
  );
}
