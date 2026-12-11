"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { STYLE_LIEN_PAGE } from "@/components/liste/pagination-liste";
import { Pastille } from "@/components/ui/pastille";
import { ANOMALIES_EMPLOYES_PAR_PAGE, CHEMIN_DETAIL_JOUR, CHEMIN_PLANNING_VUE } from "@/lib/constantes";
import { formaterJourCourt } from "@/lib/formats";
import type { AnomaliesEmploye, LigneAnomalie } from "@/lib/metier/anomalies";
import { formaterDuree } from "@/lib/metier/programme";
import { chaineRecherche } from "@/lib/metier/recherche";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { cn } from "@/lib/utils";
import { ICONES_ANOMALIES, TONS_ANOMALIES } from "./anomalies-apparence";

const textes = TEXTES_PRESENCE.statistiques.graphiques.anomalies;
const CLASSES_LIGNE = "flex min-h-11 items-center gap-2 rounded-md px-2 py-1 lg:min-h-9";

/** Page où l'on corrige : le Détail jour (pointage manquant), sinon le Planning du mois (affecter un événement). */
export type DestinationAnomalie = "detail_jour" | "planning" | null;

function lienCorrection(ligne: LigneAnomalie, destination: DestinationAnomalie): string | null {
  if (destination === "detail_jour") return `${CHEMIN_DETAIL_JOUR}${chaineRecherche({ employe: ligne.employeId, date: ligne.jour })}`;
  if (destination === "planning") return `${CHEMIN_PLANNING_VUE("mensuel")}${chaineRecherche({ par: "employe", employe: ligne.employeId, mois: ligne.jour.slice(0, 7) })}`;
  return null;
}

/**
 * Une ligne par employé (« Adil Naciri · 3 anomalies »), dépliable pour voir ses anomalies,
 * par pages de 10 employés avec Précédent et Suivant (demande du responsable du 11/12/2026).
 */
export function ListeAnomaliesEmployes({ groupes, destination }: { groupes: AnomaliesEmploye[]; destination: DestinationAnomalie }) {
  const [page, setPage] = useState(1);
  const nombrePages = Math.max(1, Math.ceil(groupes.length / ANOMALIES_EMPLOYES_PAR_PAGE));
  const pageAffichee = Math.min(page, nombrePages);
  const debut = (pageAffichee - 1) * ANOMALIES_EMPLOYES_PAR_PAGE;
  const visibles = groupes.slice(debut, debut + ANOMALIES_EMPLOYES_PAR_PAGE);
  return (
    <>
      <ul aria-labelledby="titre-anomalies" className="grid grid-cols-1 items-start gap-x-6 lg:grid-cols-2">
        {visibles.map((groupe) => (
          <li key={groupe.employeId} className="border-t border-bordure">
            <GroupeEmploye groupe={groupe} destination={destination} />
          </li>
        ))}
      </ul>
      {nombrePages > 1 && (
        <nav aria-label={textes.pagination} className="flex items-center justify-between gap-3 border-t border-bordure pt-2">
          <BoutonPage visible={pageAffichee > 1} onClick={() => setPage(pageAffichee - 1)}>
            <ChevronLeft className="size-4" aria-hidden="true" />
            {textes.precedente}
          </BoutonPage>
          <p className="text-sm tabular-nums text-texte-secondaire" aria-live="polite">{textes.page(pageAffichee, nombrePages)}</p>
          <BoutonPage visible={pageAffichee < nombrePages} onClick={() => setPage(pageAffichee + 1)}>
            {textes.suivante}
            <ChevronRight className="size-4" aria-hidden="true" />
          </BoutonPage>
        </nav>
      )}
    </>
  );
}

function BoutonPage({ visible, onClick, children }: { visible: boolean; onClick: () => void; children: ReactNode }) {
  if (!visible) return <span />;
  return (
    <button type="button" onClick={onClick} className={STYLE_LIEN_PAGE}>
      {children}
    </button>
  );
}

function GroupeEmploye({ groupe, destination }: { groupe: AnomaliesEmploye; destination: DestinationAnomalie }) {
  return (
    <details className="group">
      <summary
        className={cn(CLASSES_LIGNE, "cursor-pointer list-none transition-colors duration-150 hover:bg-fond focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaire [&::-webkit-details-marker]:hidden")}
        title={`${groupe.nomComplet} (${groupe.matricule}) · ${groupe.departement}`}
      >
        <ChevronDown className="size-4 shrink-0 -rotate-90 text-texte-secondaire transition-transform duration-150 group-open:rotate-0 motion-reduce:transition-none" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-texte">{groupe.nomComplet}</span>
        <Pastille ton="attention">{textes.total(groupe.lignes.length)}</Pastille>
      </summary>
      <ol className="mb-1 ms-6 border-s border-bordure ps-2">
        {groupe.lignes.map((ligne) => (
          <li key={`${ligne.jour}-${ligne.anomalie}`}>
            <LigneAnomalieEmploye ligne={ligne} lien={lienCorrection(ligne, destination)} />
          </li>
        ))}
      </ol>
    </details>
  );
}

function LigneAnomalieEmploye({ ligne, lien }: { ligne: LigneAnomalie; lien: string | null }) {
  const libelle = ligne.anomalie === "retard" && ligne.retardMinutes ? textes.retardDe(formaterDuree(ligne.retardMinutes)) : textes.types[ligne.anomalie];
  const contenu = (
    <>
      <span className="w-24 shrink-0 text-sm tabular-nums text-texte-secondaire">{formaterJourCourt(ligne.jour)}</span>
      <span className="min-w-0 flex-1">
        <Pastille ton={TONS_ANOMALIES[ligne.anomalie]} Icone={ICONES_ANOMALIES[ligne.anomalie]}>{libelle}</Pastille>
      </span>
    </>
  );
  if (!lien) return <div className={CLASSES_LIGNE}>{contenu}</div>;
  return (
    <Link
      href={lien}
      aria-label={textes.corriger(ligne.nomComplet, formaterJourCourt(ligne.jour))}
      className={cn(CLASSES_LIGNE, "transition-colors duration-150 hover:bg-fond focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaire")}
    >
      {contenu}
      <ChevronRight className="size-4 shrink-0 text-texte-secondaire" aria-hidden="true" />
    </Link>
  );
}
