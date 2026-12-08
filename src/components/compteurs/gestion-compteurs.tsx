"use client";

import { useState } from "react";
import { Gauge, Lock } from "lucide-react";
import { supprimerCompteur } from "@/app/(connecte)/presence/compteurs/actions";
import { GestionListe, type ColonneListe } from "@/components/liste/gestion-liste";
import { Pastille } from "@/components/ui/pastille";
import { REMISES_CUMUL } from "@/lib/constantes";
import { nomCourt } from "@/lib/metier/compteurs/format";
import type { RemiseCumul } from "@/lib/metier/compteurs/periodes";
import { TEXTES_COMPTEURS as textes } from "@/lib/textes/compteurs";
import type { Compteur } from "@/types";
import { BoutonFiltre } from "@/components/ui/bouton-filtre";
import { EtatCompteur } from "./etat-compteur";
import { FormulaireCompteur } from "./formulaire-compteur";

type FiltreEtat = "tous" | "actifs" | "inactifs";
type FiltreType = "tous" | "standards" | "personnalises";

const estStandard = (compteur: Compteur) => compteur.pack !== null;

/** Dans l'ordre des noms courts (V01, V02...), comme dans Gestor. */
const trier = (compteurs: Compteur[]) => [...compteurs].sort((a, b) => a.nomCourt - b.nomCourt);

/** Deux lignes par compteur, comme dans Gestor : la variation du jour (V01), puis le cumul (C01). */
const VARIANTES = ["V", "C"] as const;
const sorteDe = (variante: string | null): "V" | "C" => (variante === "C" ? "C" : "V");
/** Numéro de ligne de Gestor : 001 pour V01, 002 pour C01, 003 pour V02... */
const numeroLigne = (compteur: Compteur, variante: string | null) => String(compteur.nomCourt * 2 - (sorteDe(variante) === "V" ? 1 : 0)).padStart(3, "0");

const COLONNES: ColonneListe<Compteur>[] = [
  {
    titre: textes.colonnes.numero,
    rendu: (compteur, variante) => <span className="font-mono text-sm tabular-nums text-texte-secondaire">{numeroLigne(compteur, variante)}</span>,
  },
  {
    titre: textes.colonnes.libelle,
    rendu: (compteur, variante) => (
      <span className="flex flex-wrap items-center gap-2">
        <span className={sorteDe(variante) === "C" ? "text-texte-secondaire" : "font-medium text-texte"}>{textes.libelleLigne(compteur.nom, sorteDe(variante))}</span>
        {compteur.pack && sorteDe(variante) === "V" && <Pastille ton="neutre" Icone={Lock}>{textes.standard.badge}</Pastille>}
      </span>
    ),
  },
  {
    titre: textes.colonnes.nomCourt,
    rendu: (compteur, variante) => {
      const sorte = sorteDe(variante);
      return (
        <span className={sorte === "C" ? "rounded bg-primaire px-1.5 py-0.5 font-mono text-sm font-semibold text-sur-couleur" : "rounded bg-canevas px-1.5 py-0.5 font-mono text-sm font-semibold text-marine"}>
          {nomCourt(compteur.nomCourt, sorte)}
        </span>
      );
    },
  },
  { titre: textes.colonnes.famille, estCommune: true, estSecondaire: true, rendu: (compteur) => (compteur.pack ? textes.standard.familles[compteur.pack.famille] : textes.personnalise) },
  { titre: textes.colonnes.cumul, estCommune: true, estSecondaire: true, rendu: (compteur) => <Pastille ton="neutre">{textes.cumul(compteur.remiseCumul, compteur.departDroit)}</Pastille> },
  { titre: textes.colonnes.unite, estCommune: true, estSecondaire: true, rendu: (compteur) => textes.unitesCourtes[compteur.unite] },
  { titre: textes.colonnes.etat, estCommune: true, rendu: (compteur) => <EtatCompteur compteur={compteur} /> },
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
        variantes={VARIANTES}
      />
    </div>
  );
}
