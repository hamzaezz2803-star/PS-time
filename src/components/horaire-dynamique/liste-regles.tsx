"use client";

import { ClockArrowUp, TriangleAlert } from "lucide-react";
import { supprimerRegle } from "@/app/(connecte)/programme/horaire-dynamique/actions";
import { GestionListe, type ColonneListe } from "@/components/liste/gestion-liste";
import type { OptionSelection } from "@/components/ui/champ-selection";
import { minutesVersHeure } from "@/lib/metier/programme";
import { TEXTES_HORAIRE_DYNAMIQUE as textes } from "@/lib/textes/horaire-dynamique";
import type { RegleHoraireListe } from "@/types";
import { PastilleRegle } from "./couleur-regle";
import { FormulaireRegle } from "./formulaire-regle";
import { InterrupteurRegle } from "./interrupteur-regle";
import { JoursSemaine } from "./jours-semaine";

const COLONNES: ColonneListe<RegleHoraireListe>[] = [
  {
    titre: textes.colonnes.regle,
    rendu: (regle) => (
      <span className="flex items-center gap-2">
        <span className="rounded-md bg-bandeau px-2 py-0.5 font-mono text-sm font-semibold text-white">{regle.code}</span>
        <span className="font-medium text-texte">{regle.libelle}</span>
      </span>
    ),
  },
  {
    titre: textes.colonnes.plages,
    rendu: (regle) => (
      <ul className="flex flex-col gap-1.5">
        {regle.plages.map((plage) => (
          <li key={plage.id} className="flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap text-sm tabular-nums text-texte">{textes.fenetre(minutesVersHeure(plage.debut), minutesVersHeure(plage.fin))}</span>
            <PastilleRegle couleur={plage.couleur} code={plage.profilCode} nom={plage.profilNom} />
            <JoursSemaine jours={plage.jours} />
          </li>
        ))}
      </ul>
    ),
  },
  {
    titre: textes.colonnes.employes,
    estSecondaire: true,
    rendu: (regle) => <span className="whitespace-nowrap text-sm text-texte-secondaire">{textes.nombreEmployes(regle.nombreEmployes)}</span>,
  },
  { titre: textes.colonnes.etat, rendu: (regle) => <InterrupteurRegle id={regle.id} estActif={regle.estActif} /> },
];

/** Règles de reconnaissance : liste, création, modification, activation et suppression. */
export function ListeRegles({ regles, profils }: { regles: RegleHoraireListe[]; profils: OptionSelection[] }) {
  return (
    <div className="flex flex-col gap-4">
      {profils.length === 0 && (
        <p className="flex items-start gap-2.5 rounded-lg border border-attention/40 bg-attention/5 p-3 text-sm text-texte">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-attention" aria-hidden="true" />
          {textes.manqueProfil}
        </p>
      )}
      <GestionListe
        elements={regles}
        colonnes={COLONNES}
        textes={textes}
        icone={ClockArrowUp}
        rendreFormulaire={(proprietes) => <FormulaireRegle {...proprietes} profils={profils} />}
        actionSupprimer={supprimerRegle}
      />
    </div>
  );
}
