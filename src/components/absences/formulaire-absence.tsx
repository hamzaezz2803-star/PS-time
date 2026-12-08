"use client";

import { useState } from "react";
import { Users, UsersRound } from "lucide-react";
import { creerAbsences } from "@/app/(connecte)/exceptions/absences/actions";
import { ChoixCibleEmployes, type GroupeChoisissable } from "@/components/employes/choix-cible-employes";
import type { EmployeChoisissable } from "@/components/employes/choix-employes";
import { useFormulaireListe } from "@/components/liste/utiliser-formulaire-liste";
import { SectionFormulaire } from "@/components/programme/section-formulaire";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import type { ElementArbre } from "@/lib/metier/arbre";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_ABSENCES as textes } from "@/lib/textes/absences";
import { lireTexte } from "@/lib/validation/commun";
import type { EtatFormulaire, EvenementSaisissable } from "@/types";
import { AucunEvenement, EvenementEtPeriode } from "./evenement-et-periode";

type Succes = NonNullable<EtatFormulaire["succes"]>;

/**
 * Saisie d'un événement pour un ou plusieurs employés (par personne, par groupe ou par
 * département) : événement, puis journées entières (du, au) ou quelques heures sur un jour.
 */
export function FormulaireAbsence({
  employes,
  groupes,
  departements,
  evenements,
  onTermine,
  onAnnuler,
}: {
  employes: EmployeChoisissable[];
  groupes: GroupeChoisissable[];
  departements: ElementArbre[];
  evenements: EvenementSaisissable[];
  onTermine: (succes: Succes) => void;
  onAnnuler: () => void;
}) {
  const [etat, action, enCours] = useFormulaireListe(creerAbsences, onTermine);
  const [aujourdhui] = useState(() => jourDansFuseau(new Date(), FUSEAU_HORAIRE));
  const employesCoches = etat.saisie ? etat.saisie.getAll("employes").map(lireTexte) : [];
  const [evenementId, setEvenementId] = useState(() => (etat.saisie ? lireTexte(etat.saisie.get("evenementId")) : ""));
  const estReligieux = evenements.find((evenement) => evenement.id === evenementId)?.estReligieux ?? false;

  if (evenements.length === 0) return <AucunEvenement />;

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      <div key={etat.numeroReponse} className="flex flex-1 flex-col gap-7 overflow-y-auto px-5 py-5 sm:px-6">
        <SectionFormulaire titre={textes.sectionEmployes} icone={Users}>
          {estReligieux ? (
            // Le serveur prend lui-même tous les employés en poste sur la période.
            <p className="flex items-center gap-2 rounded-lg border border-bordure bg-fond px-4 py-3 text-sm font-semibold text-marine" aria-live="polite">
              <input type="hidden" name="tous" value="oui" />
              <UsersRound className="size-4" aria-hidden="true" />
              {textes.tousLesEmployes}
            </p>
          ) : (
            <ChoixCibleEmployes employes={employes} groupes={groupes} departements={departements} nomChamp="employes" selectionInitiale={employesCoches} textes={textes} />
          )}
          <MessageErreur message={etat.erreursChamps?.employeIds} />
        </SectionFormulaire>
        <EvenementEtPeriode etat={etat} evenements={evenements} initial={{ du: aujourdhui, au: aujourdhui, jour: aujourdhui }} onChangerEvenement={setEvenementId} />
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
