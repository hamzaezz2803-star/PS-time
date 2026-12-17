"use client";

import { useActionState, useState } from "react";
import { Save } from "lucide-react";
import { enregistrerEmployes } from "@/app/(connecte)/programme/horaire-dynamique/actions";
import { ChoixEmployes, type EmployeChoisissable } from "@/components/employes/choix-employes";
import { Bouton } from "@/components/ui/bouton";
import { ChampSelection } from "@/components/ui/champ-selection";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import type { ElementArbre } from "@/lib/metier/arbre";
import { TEXTES_HORAIRE_DYNAMIQUE as textes } from "@/lib/textes/horaire-dynamique";
import type { EtatFormulaire, RegleHoraireListe } from "@/types";

/**
 * Employés d'une règle : on choisit la règle, puis on coche ses employés. Un employé n'a qu'une
 * règle : le cocher ici le retire de son ancienne règle.
 */
export function EmployesHoraireDynamique({
  regles,
  employes,
  departements,
  reglesEmployes,
}: {
  regles: RegleHoraireListe[];
  employes: EmployeChoisissable[];
  departements: ElementArbre[];
  reglesEmployes: Record<string, string>;
}) {
  const [etat, action, enCours] = useActionState(enregistrerEmployes, {} as EtatFormulaire);
  const [regleId, setRegleId] = useState(regles[0]?.id ?? "");
  const regle = regles.find((element) => element.id === regleId);
  const selection = Object.keys(reglesEmployes).filter((employeId) => reglesEmployes[employeId] === regleId);

  if (!regle) return <p className="rounded-xl border border-bordure bg-surface p-5 text-sm text-texte-secondaire shadow-carte">{textes.aucuneRegle}</p>;

  return (
    <form action={action} className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-base font-semibold text-marine">{textes.titreEmployes}</h2>
        <div className="sm:w-80">
          <ChampSelection
            nom="regle"
            libelle={textes.regleDesEmployes}
            options={regles.map((element) => ({ valeur: element.id, libelle: element.nom }))}
            value={regleId}
            onChange={(e) => setRegleId(e.target.value)}
          />
        </div>
      </div>
      <input type="hidden" name="code" value={regle.code} />
      <ChoixEmployes key={regleId} employes={employes} departements={departements} nomChamp="employes" selectionInitiale={selection} textes={textes} />
      <div className="flex flex-col gap-3 border-t border-bordure pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div aria-live="polite">
          <MessageSucces message={etat.succes?.message} />
          <MessageErreur message={etat.message} />
        </div>
        <Bouton type="submit" disabled={enCours || employes.length === 0} className="w-full sm:w-fit">
          <Save className="size-5" aria-hidden="true" />
          {enCours ? textes.enregistrementEnCours : textes.enregistrerEmployes}
        </Bouton>
      </div>
    </form>
  );
}
