"use client";

import { useState } from "react";
import { CalendarDays, Clock, Sun, SunMedium } from "lucide-react";
import { valeurSaisie, type EtatFormulaireListe } from "@/components/liste/utiliser-formulaire-liste";
import { SectionFormulaire } from "@/components/programme/section-formulaire";
import { ChampDate } from "@/components/ui/champ-date";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { ChampSelection } from "@/components/ui/champ-selection";
import { ChoixCartes, type OptionCarte } from "@/components/ui/choix-cartes";
import { LONGUEUR_MAX_REMARQUE_ABSENCE } from "@/lib/constantes";
import { TEXTES_ABSENCES as textes } from "@/lib/textes/absences";
import type { EvenementSaisissable } from "@/types";

type Duree = "journees" | "demi_journee" | "heures";

/** Valeurs de départ des champs (création : aujourd'hui ; modification : la saisie existante). */
export type ValeursEvenement = Partial<Record<"evenementId" | "duree" | "du" | "au" | "jour" | "de" | "a" | "remarque", string>>;

const OPTIONS_DUREE: OptionCarte<Duree>[] = [
  { valeur: "journees", libelle: textes.journees, Icone: Sun },
  { valeur: "demi_journee", libelle: textes.enDemiJournee, Icone: SunMedium },
  { valeur: "heures", libelle: textes.enHeures, Icone: Clock },
];

export function AucunEvenement() {
  return <p className="m-5 rounded-lg border border-bordure bg-fond p-4 text-base text-texte-secondaire">{textes.aucunEvenement}</p>;
}

/**
 * Événement, durée et dates. Recréé à chaque réponse du serveur (clé du formulaire) : son état
 * repart alors de la dernière saisie, comme les autres champs.
 */
export function EvenementEtPeriode({
  etat,
  evenements,
  initial,
}: {
  etat: EtatFormulaireListe;
  evenements: EvenementSaisissable[];
  initial: ValeursEvenement;
}) {
  const erreurs = etat.erreursChamps;
  const valeur = (nom: keyof ValeursEvenement) => valeurSaisie(etat, nom, initial[nom] ?? "");
  const [evenementId, setEvenementId] = useState(() => valeur("evenementId"));
  const [duree, setDuree] = useState<Duree>(() => OPTIONS_DUREE.find((option) => option.valeur === valeur("duree"))?.valeur ?? "journees");
  const accepteHeures = evenements.find((evenement) => evenement.id === evenementId)?.estSaisiEnHeures ?? false;
  const dureeEffective: Duree = duree === "heures" && !accepteHeures ? "journees" : duree;
  const durees = accepteHeures ? OPTIONS_DUREE : OPTIONS_DUREE.filter((option) => option.valeur !== "heures");
  const options = evenements.map((evenement) => ({ valeur: evenement.id, libelle: `${evenement.code} · ${evenement.nom}` }));

  return (
    <SectionFormulaire titre={textes.sectionEvenement} icone={CalendarDays}>
      <ChampSelection
        nom="evenementId"
        libelle={textes.evenement}
        options={options}
        optionVide={textes.choisirEvenement}
        // Non contrôlé : React vide le formulaire après l'envoi ; la valeur par défaut, elle, est gardée.
        defaultValue={evenementId}
        onChange={(evenement) => setEvenementId(evenement.target.value)}
        erreur={erreurs?.evenementId}
        required
      />
      <ChoixCartes nom="duree" legende={textes.duree} options={durees} valeur={dureeEffective} onChanger={setDuree} classeGrille={accepteHeures ? "sm:grid-cols-3" : undefined} />

      {dureeEffective === "journees" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <ChampDate nom="du" libelle={textes.du} required defaultValue={valeur("du")} erreur={erreurs?.du} />
          <ChampDate nom="au" libelle={textes.au} required defaultValue={valeur("au")} erreur={erreurs?.au} />
        </div>
      ) : dureeEffective === "demi_journee" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <ChampDate nom="jour" libelle={textes.jour} required defaultValue={valeur("jour")} erreur={erreurs?.jour ?? erreurs?.du} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <ChampDate nom="jour" libelle={textes.jour} required defaultValue={valeur("jour")} erreur={erreurs?.jour} />
          <ChampFormulaire nom="de" libelle={textes.de} type="time" required defaultValue={valeur("de")} erreur={erreurs?.de} className="tabular-nums" />
          <ChampFormulaire nom="a" libelle={textes.a} type="time" required defaultValue={valeur("a")} erreur={erreurs?.a} className="tabular-nums" />
        </div>
      )}
      <ChampFormulaire nom="remarque" libelle={textes.remarque} defaultValue={valeur("remarque")} maxLength={LONGUEUR_MAX_REMARQUE_ABSENCE} autoComplete="off" erreur={erreurs?.remarque} />
    </SectionFormulaire>
  );
}
