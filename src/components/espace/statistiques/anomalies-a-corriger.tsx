import { Pastille } from "@/components/ui/pastille";
import { ANOMALIES_EMPLOYES_MAX } from "@/lib/constantes";
import { compterAnomalies, regrouperParEmploye, type LigneAnomalie } from "@/lib/metier/anomalies";
import type { Anomalie } from "@/lib/metier/planning-consultation";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { ICONES_ANOMALIES, TONS_ANOMALIES } from "./anomalies-apparence";
import { ListeAnomaliesEmployes, type DestinationAnomalie } from "./liste-anomalies-employes";

const textes = TEXTES_PRESENCE.statistiques.graphiques.anomalies;

/**
 * Anomalies de la période à corriger (absence non justifiée, retard, sortie manquante), regroupées
 * par employé, le plus récent d'abord. Un clic sur une anomalie mène à la page où l'on corrige.
 */
export function AnomaliesACorriger({ lignes, destination }: { lignes: LigneAnomalie[]; destination: DestinationAnomalie }) {
  const totaux = compterAnomalies(lignes);
  const groupes = regrouperParEmploye(lignes);
  // Seuls les employés les plus récents partent vers le navigateur : la page reste légère.
  const envoyes = groupes.slice(0, ANOMALIES_EMPLOYES_MAX);
  return (
    <section aria-labelledby="titre-anomalies" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="titre-anomalies" className="text-base font-semibold text-marine">
          {textes.titre} <span className="ms-1 rounded-md bg-fond px-2 py-0.5 text-sm font-medium tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">{textes.total(lignes.length)}</span>
        </h3>
        {lignes.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {(Object.keys(totaux) as Anomalie[]).map((anomalie) => (
              <li key={anomalie}>
                <Pastille ton={TONS_ANOMALIES[anomalie]} Icone={ICONES_ANOMALIES[anomalie]}>{`${textes.types[anomalie]} : ${totaux[anomalie]}`}</Pastille>
              </li>
            ))}
          </ul>
        )}
      </div>
      {lignes.length === 0 ? (
        <p className="rounded-lg bg-fond px-3 py-4 text-sm text-texte-secondaire">{textes.vide}</p>
      ) : (
        <>
          {groupes.length > envoyes.length && <p className="text-sm text-texte-secondaire">{textes.affichees(envoyes.length, groupes.length)}</p>}
          <ListeAnomaliesEmployes groupes={envoyes} destination={destination} />
        </>
      )}
    </section>
  );
}
