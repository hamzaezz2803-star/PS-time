"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, CircleCheck, CircleSlash, Plus } from "lucide-react";
import { Carte } from "@/components/detail-jour/cartes-jour";
import { Pastille } from "@/components/ui/pastille";
import { CHEMIN_ABSENCES } from "@/lib/constantes";
import { chaineRecherche } from "@/lib/metier/recherche";
import { TEXTES_ABSENCES as textes } from "@/lib/textes/absences";
import type { EvenementDuJour, EvenementSaisissable } from "@/types";
import { LigneEvenementJour, type CorrectionEvenements } from "./ligne-evenement-jour";
import { EvenementAffiche } from "./liste-absences";
import { decrirePeriode } from "./periode-absence";

/** Retenu ce jour-là ou non (rien pour une saisie en heures ou en demi-journée). */
function Validation({ estValide }: { estValide: boolean | null }) {
  if (estValide === null) return null;
  if (estValide) return <Pastille ton="succes" Icone={CircleCheck}>{textes.valide}</Pastille>;
  return (
    <span title={textes.aideNonValide}>
      <Pastille ton="neutre" Icone={CircleSlash}>{textes.nonValide}</Pastille>
      <span className="sr-only">{textes.aideNonValide}</span>
    </span>
  );
}

/** Événement en lecture : sans droit de saisie, sur plusieurs jours, masqué ou affecté depuis le Planning. */
function EvenementLu({ evenement, correction }: { evenement: EvenementDuJour; correction?: CorrectionEvenements }) {
  const lien = correction && !evenement.estJustification ? `${CHEMIN_ABSENCES}${chaineRecherche({ employe: correction.matricule, jour: correction.date })}` : null;
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <EvenementAffiche code={evenement.code} nom={evenement.nom} type={evenement.type} />
      <span className="flex flex-col gap-1 text-sm sm:items-end">
        <span className="tabular-nums text-texte">{decrirePeriode(evenement)}</span>
        <Validation estValide={evenement.estValide} />
        {evenement.estJustification && <span className="text-texte-secondaire">{textes.affecteDepuisPlanning}</span>}
        {evenement.remarque && <span className="text-texte-secondaire">{evenement.remarque}</span>}
        {lien && (
          <Link href={lien} className="inline-flex min-h-11 items-center font-semibold text-primaire underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-8">
            {textes.modifierSaisie}
          </Link>
        )}
      </span>
    </div>
  );
}

/** Se corrige ici : une saisie de ce seul jour, d'un événement encore proposé, pas affectée depuis le Planning. */
const estCorrigible = (evenement: EvenementDuJour, saisissables: readonly EvenementSaisissable[]) =>
  !evenement.estJustification && evenement.debut === evenement.fin && saisissables.some(({ id }) => id === evenement.evenementId);

/**
 * Détail jour, entre les pointages et les compteurs : événements de l'employé ce jour-là, à
 * ajouter, modifier ou supprimer sur place (13/12/2026, demande du responsable).
 */
export function CarteEvenementsJour({ evenements, correction }: { evenements: EvenementDuJour[]; correction?: CorrectionEvenements }) {
  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [message, setMessage] = useState<string>();
  const peutSaisir = correction !== undefined && correction.saisissables.length > 0;
  const avecAjout = peutSaisir && (ajoutOuvert || evenements.length === 0);
  const terminer = (texte: string) => {
    setMessage(texte);
    setAjoutOuvert(false);
  };
  const action = peutSaisir && !avecAjout && (
    <button
      type="button"
      onClick={() => setAjoutOuvert(true)}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9"
    >
      <Plus className="size-4" aria-hidden="true" />
      {textes.ajouterAuJour}
    </button>
  );

  return (
    <Carte titre={textes.carteTitre} Icone={CalendarDays} action={action}>
      <ul className="flex flex-col divide-y divide-bordure">
        {evenements.map((evenement) => (
          <li key={evenement.id} className="py-3 first:pt-0 last:pb-0">
            {correction && estCorrigible(evenement, correction.saisissables) ? (
              <LigneEvenementJour evenement={evenement} correction={correction} onTermine={terminer} statut={<Validation estValide={evenement.estValide} />} />
            ) : (
              <EvenementLu evenement={evenement} correction={correction} />
            )}
          </li>
        ))}
        {avecAjout && (
          <li className="py-3 first:pt-0 last:pb-0">
            <LigneEvenementJour correction={correction} onTermine={terminer} onAnnuler={evenements.length > 0 ? () => setAjoutOuvert(false) : undefined} />
          </li>
        )}
      </ul>
      {correction && !peutSaisir && evenements.length === 0 && <p className="text-sm text-texte-secondaire">{textes.aucunEvenement}</p>}
      <p role="status" className="mt-3 text-sm font-medium text-succes empty:hidden">
        {message}
      </p>
    </Carte>
  );
}
