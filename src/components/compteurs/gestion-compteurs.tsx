"use client";

import { useState } from "react";
import { Gauge, Lock } from "lucide-react";
import { supprimerCompteur } from "@/app/(connecte)/presence/compteurs/actions";
import { GestionListe, type ColonneListe } from "@/components/liste/gestion-liste";
import { Pastille } from "@/components/ui/pastille";
import { REMISES_CUMUL } from "@/lib/constantes";
import type { RemiseCumul } from "@/lib/metier/compteurs/periodes";
import { TEXTES_COMPTEURS as textes } from "@/lib/textes/compteurs";
import type { Compteur } from "@/types";
import { BoutonFiltre } from "./bouton-filtre";
import { EtatCompteur } from "./etat-compteur";
import { FormulaireCompteur } from "./formulaire-compteur";

type FiltreEtat = "tous" | "actifs" | "inactifs";
type FiltreType = "tous" | "standards" | "personnalises";

const estStandard = (compteur: Compteur) => compteur.pack !== null;

/** Compteurs standards d'abord (ordre du document), puis ceux du client par libellé. */
const trier = (compteurs: Compteur[]) =>
  [...compteurs].sort((a, b) => (a.pack?.numero ?? Infinity) - (b.pack?.numero ?? Infinity) || a.nom.localeCompare(b.nom, "fr"));

const COLONNES: ColonneListe<Compteur>[] = [
  {
    titre: textes.colonnes.compteur,
    rendu: (compteur) => (
      <span className="flex min-w-0 flex-col">
        <span className="flex flex-wrap items-center gap-2">
          {compteur.nom}
          {compteur.pack && <Pastille ton="neutre" Icone={Lock}>{textes.standard.badge}</Pastille>}
        </span>
        <span className="truncate text-sm font-normal text-texte-secondaire">{compteur.description ?? compteur.code}</span>
      </span>
    ),
  },
  {
    titre: textes.colonnes.cumul,
    rendu: (compteur) => <Pastille ton="neutre">{textes.cumul(compteur.remiseCumul, compteur.departDroit)}</Pastille>,
  },
  { titre: textes.colonnes.unite, estSecondaire: true, rendu: (compteur) => textes.unitesCourtes[compteur.unite] },
  { titre: textes.colonnes.etat, rendu: (compteur) => <EtatCompteur compteur={compteur} /> },
];

/**
 * Tous les compteurs dans une seule liste : les standards (fixes : consultés, activés ou désactivés)
 * et ceux créés par le client (« Nouveau compteur »). Filtres type, cumul et état.
 */
export function GestionCompteurs({ compteurs }: { compteurs: Compteur[] }) {
  const [type, setType] = useState<FiltreType>("tous");
  const [remise, setRemise] = useState<RemiseCumul | null>(null);
  const [filtreEtat, setFiltreEtat] = useState<FiltreEtat>("tous");
  const visibles = trier(compteurs).filter(
    (compteur) =>
      (type === "tous" || estStandard(compteur) === (type === "standards")) &&
      (!remise || compteur.remiseCumul === remise) &&
      (filtreEtat === "tous" || compteur.estActif === (filtreEtat === "actifs")),
  );

  return (
    <div className="flex flex-col gap-4">
      {compteurs.length > 0 && (
        <div role="group" aria-label={textes.filtres.libelle} className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-canevas p-1" role="group" aria-label={textes.filtres.type}>
            {(["tous", "standards", "personnalises"] as const).map((valeur) => (
              <BoutonFiltre key={valeur} estChoisi={type === valeur} onClick={() => setType(valeur)}>{textes.filtres.types[valeur]}</BoutonFiltre>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-canevas p-1" role="group" aria-label={textes.filtres.cumul}>
            <BoutonFiltre estChoisi={remise === null} onClick={() => setRemise(null)}>{textes.filtres.toutes}</BoutonFiltre>
            {REMISES_CUMUL.map((valeur) => (
              <BoutonFiltre key={valeur} estChoisi={remise === valeur} onClick={() => setRemise(valeur)}>{textes.remises[valeur]}</BoutonFiltre>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-canevas p-1" role="group" aria-label={textes.filtres.etat}>
            {(["tous", "actifs", "inactifs"] as const).map((valeur) => (
              <BoutonFiltre key={valeur} estChoisi={filtreEtat === valeur} onClick={() => setFiltreEtat(valeur)}>{textes.filtres[valeur]}</BoutonFiltre>
            ))}
          </div>
        </div>
      )}
      <GestionListe
        elements={visibles}
        colonnes={COLONNES}
        textes={{ ...textes, vide: compteurs.length === 0 ? textes.vide : textes.aucunFiltre, videAction: compteurs.length === 0 ? textes.videAction : "" }}
        icone={Gauge}
        rendreFormulaire={(proprietes) => <FormulaireCompteur {...proprietes} />}
        actionSupprimer={supprimerCompteur}
        estEnLectureSeule={estStandard}
      />
    </div>
  );
}
