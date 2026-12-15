"use client";

import { UserRound } from "lucide-react";
import { modifierAbsence } from "@/app/(connecte)/exceptions/absences/actions";
import { LienSupprimerSaisie } from "@/components/liste/gestion-saisie";
import { useFormulaireListe } from "@/components/liste/utiliser-formulaire-liste";
import { SectionFormulaire } from "@/components/programme/section-formulaire";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { minutesVersHeure } from "@/lib/metier/programme";
import { TEXTES_ABSENCES as textes } from "@/lib/textes/absences";
import type { AbsenceListe, EtatFormulaire, EvenementSaisissable } from "@/types";
import { AucunEvenement, EvenementEtPeriode, type ValeursEvenement } from "./evenement-et-periode";

type Succes = NonNullable<EtatFormulaire["succes"]>;

function valeursDe(absence: AbsenceListe): ValeursEvenement {
  const enHeures = !absence.estDemiJournee && absence.debutMinutes !== null && absence.finMinutes !== null;
  return {
    evenementId: absence.evenementId,
    duree: absence.estDemiJournee ? "demi_journee" : enHeures ? "heures" : "journees",
    du: absence.debut,
    au: absence.fin,
    jour: absence.debut,
    de: enHeures ? minutesVersHeure(absence.debutMinutes ?? 0) : "",
    a: enHeures ? minutesVersHeure(absence.finMinutes ?? 0) : "",
    remarque: absence.remarque ?? "",
  };
}

/** Modification d'une saisie : l'employé est affiché, l'événement, la période et la remarque se changent. */
export function ModificationAbsence({
  absence,
  evenements,
  onTermine,
  onAnnuler,
}: {
  absence: AbsenceListe;
  evenements: EvenementSaisissable[];
  onTermine: (succes: Succes) => void;
  onAnnuler: () => void;
}) {
  const [etat, action, enCours] = useFormulaireListe(modifierAbsence, onTermine);
  const nomComplet = `${absence.prenom} ${absence.nom}`;
  if (evenements.length === 0) return <AucunEvenement />;

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="id" value={absence.id} />
      <div key={etat.numeroReponse} className="flex flex-1 flex-col gap-7 overflow-y-auto px-5 py-5 sm:px-6">
        <SectionFormulaire titre={textes.employeConcerne} icone={UserRound}>
          <p className="text-base text-texte">
            <span className="font-semibold">{nomComplet}</span> <span className="font-mono tabular-nums text-texte-secondaire">({absence.matricule})</span> · {absence.departement}
          </p>
        </SectionFormulaire>
        <EvenementEtPeriode etat={etat} evenements={evenements} initial={valeursDe(absence)} />
        <LienSupprimerSaisie id={absence.id} nom={nomComplet} libelle={textes.supprimer(nomComplet)} />
      </div>
      <PiedFormulaire
        message={etat.message}
        enCours={enCours}
        libelle={textes.enregistrer}
        libelleEnCours={textes.enregistrementEnCours}
        libelleAnnuler={textes.annuler}
        onAnnuler={onAnnuler}
      />
    </form>
  );
}
