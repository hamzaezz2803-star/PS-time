"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { useFormulaireListe, valeurSaisie } from "@/components/liste/utiliser-formulaire-liste";
import { SectionFormulaire } from "@/components/programme/section-formulaire";
import { ChampDate } from "@/components/ui/champ-date";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { ChampSelection } from "@/components/ui/champ-selection";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { FUSEAU_HORAIRE, LONGUEUR_MAX_REMARQUE_ABSENCE } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";
import type { EtatFormulaire, EvenementSaisissable } from "@/types";

type Succes = NonNullable<EtatFormulaire["succes"]>;

/** Nouvelle demande : un employé (sauf si l'employé demande pour lui-même), un événement, des journées entières du ... au ..., une remarque. */
export function FormulaireDemande({
  actionEnvoyer,
  employes,
  evenements,
  onTermine,
  onAnnuler,
}: {
  actionEnvoyer: (etat: EtatFormulaire, formulaire: FormData) => Promise<EtatFormulaire>;
  employes: EmployeChoisissable[] | null;
  evenements: EvenementSaisissable[];
  onTermine: (succes: Succes) => void;
  onAnnuler: () => void;
}) {
  const [etat, action, enCours] = useFormulaireListe(actionEnvoyer, onTermine);
  const [aujourdhui] = useState(() => jourDansFuseau(new Date(), FUSEAU_HORAIRE));
  const erreurs = etat.erreursChamps;
  const valeur = (nom: string, initiale = "") => valeurSaisie(etat, nom, initiale);

  const manque = employes?.length === 0 ? textes.aucunEmploye : evenements.length > 0 ? null : employes ? textes.aucunEvenement : textes.mesDemandes.aucunEvenement;
  if (manque) {
    return <p className="m-5 rounded-lg border border-bordure bg-fond p-4 text-base text-texte-secondaire">{manque}</p>;
  }

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      <div key={etat.numeroReponse} className="flex flex-1 flex-col gap-7 overflow-y-auto px-5 py-5 sm:px-6">
        <SectionFormulaire titre={textes.titreCreation} icone={CalendarDays}>
          {employes && (
            <ChampSelection
              nom="employeId"
              libelle={textes.champs.employe}
              options={employes.map((employe) => ({ valeur: employe.id, libelle: `${employe.nomComplet} · ${employe.matricule}` }))}
              optionVide={textes.choisirEmploye}
              defaultValue={valeur("employeId")}
              erreur={erreurs?.employeId}
              required
            />
          )}
          <ChampSelection
            nom="evenementId"
            libelle={textes.champs.evenement}
            options={evenements.map((evenement) => ({ valeur: evenement.id, libelle: `${evenement.code} · ${evenement.nom}` }))}
            optionVide={textes.choisirEvenement}
            defaultValue={valeur("evenementId")}
            erreur={erreurs?.evenementId}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampDate nom="du" libelle={textes.champs.du} required min={employes ? undefined : aujourdhui} defaultValue={valeur("du", aujourdhui)} erreur={erreurs?.du} />
            <ChampDate nom="au" libelle={textes.champs.au} required min={employes ? undefined : aujourdhui} defaultValue={valeur("au", aujourdhui)} erreur={erreurs?.au} />
          </div>
          <ChampFormulaire nom="remarque" libelle={textes.champs.remarque} defaultValue={valeur("remarque")} maxLength={LONGUEUR_MAX_REMARQUE_ABSENCE} autoComplete="off" erreur={erreurs?.remarque} />
        </SectionFormulaire>
      </div>
      <PiedFormulaire message={etat.message} enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enregistrementEnCours} libelleAnnuler={textes.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
