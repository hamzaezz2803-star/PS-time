import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BanniereAccueil } from "@/components/espace/banniere-accueil";
import { AnomaliesACorriger } from "@/components/espace/statistiques/anomalies-a-corriger";
import { DemandesAValider } from "@/components/espace/statistiques/demandes-a-valider";
import { DerniersPointages } from "@/components/espace/statistiques/derniers-pointages";
import { StatistiquesPresence } from "@/components/espace/statistiques/statistiques-presence";
import { MessageErreur } from "@/components/ui/message-erreur";
import { DEMANDES_A_VALIDER_MAX, DERNIERS_POINTAGES_MAX, FUSEAU_HORAIRE, STATISTIQUES_PERIODES, STATISTIQUES_PERIODE_DEFAUT } from "@/lib/constantes";
import { listerDerniersPointages } from "@/lib/donnees/pointages";
import { chargerStatistiques, type DonneesStatistiques } from "@/lib/donnees/statistiques-presence";
import { obtenirUtilisateurPourEspace, type UtilisateurConnecte } from "@/lib/donnees/session";
import { lireValidateur } from "@/lib/donnees/signataires";
import { listerDemandesAValider } from "@/lib/donnees/signatures-demandes";
import { TEXTES_DEMANDES } from "@/lib/textes/demandes-conges";
import { jourDansFuseau } from "@/lib/metier/dates";
import { lignesAnomalies } from "@/lib/metier/anomalies";
import { aAccesAuModule, peutAcceder } from "@/lib/metier/droits";
import { TEXTES_ESPACE } from "@/lib/textes/espace";
import { TEXTES_NAVIGATION } from "@/lib/textes/navigation";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";

export const metadata: Metadata = { title: TEXTES_NAVIGATION.tableauDeBord };

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

export default function PageTableauDeBord({ searchParams }: { searchParams: ParametresRecherche }) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4">
      <Suspense fallback={<SqueletteTableauDeBord />}>
        <ContenuTableauDeBord searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Période choisie dans l'URL (?periode=7|14|30), sinon la période par défaut. */
function lirePeriode(valeur: string | string[] | undefined): number {
  const periode = Number(Array.isArray(valeur) ? valeur[0] : valeur);
  return (STATISTIQUES_PERIODES as readonly number[]).includes(periode) ? periode : STATISTIQUES_PERIODE_DEFAUT;
}

function SqueletteStatistiques() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">{TEXTES_PRESENCE.statistiques.chargement}</span>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((rang) => (
          <span key={rang} className="h-28 animate-pulse rounded-xl bg-canevas motion-reduce:animate-none" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3" aria-hidden="true">
        <span className="h-64 animate-pulse rounded-xl bg-canevas motion-reduce:animate-none lg:col-span-2" />
        <span className="h-64 animate-pulse rounded-xl bg-canevas motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/**
 * Carte des demandes de congé qui attendent la signature de ce compte ; null s'il ne signe pas de
 * demandes. Un échec n'empêche pas le reste du tableau de bord.
 */
async function carteDemandesAValider(utilisateur: UtilisateurConnecte) {
  if (!utilisateur.signeDesDemandes) return null;
  try {
    const demandes = await listerDemandesAValider(await lireValidateur(utilisateur), DEMANDES_A_VALIDER_MAX);
    return <DemandesAValider demandes={demandes} />;
  } catch (erreur) {
    console.error("Échec du chargement des demandes à valider", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <MessageErreur message={TEXTES_DEMANDES.tableauDeBord.echec} />;
  }
}

/** Statistiques de présence (calcul sur toute l'équipe), chargées à part pour ne pas retarder le reste. */
async function StatistiquesDuTableau({ searchParams, utilisateur }: { searchParams: ParametresRecherche; utilisateur: UtilisateurConnecte }) {
  // Calcul à l'heure de la requête (jamais figé au prérendu) : il dépend de l'instant présent.
  await connection();
  const periode = lirePeriode((await searchParams).periode);
  const instant = new Date();
  const jour = jourDansFuseau(instant, FUSEAU_HORAIRE);
  // La liste des derniers pointages est secondaire : son échec n'empêche pas les statistiques.
  const derniers = listerDerniersPointages(jour, DERNIERS_POINTAGES_MAX).catch((erreur: unknown) => {
    console.error("Échec du chargement des derniers pointages", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return null;
  });
  let donnees: DonneesStatistiques;
  try {
    donnees = await chargerStatistiques(periode, instant);
  } catch (erreur) {
    console.error("Échec du calcul des statistiques de présence", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <MessageErreur message={TEXTES_PRESENCE.statistiques.echec} className="text-base" />;
  }
  const demandes = carteDemandesAValider(utilisateur);
  const lignes = await derniers;
  const panneau = lignes ? (
    <DerniersPointages lignes={lignes} jour={jour} avecLien={peutAcceder(utilisateur, "detail_jour")} />
  ) : (
    <MessageErreur message={TEXTES_PRESENCE.statistiques.graphiques.derniers.echec} />
  );
  // Correction : le Détail jour (ajouter un pointage), sinon le Planning (affecter un événement).
  const destination = peutAcceder(utilisateur, "detail_jour") ? "detail_jour" : peutAcceder(utilisateur, "planning") ? "planning" : null;
  const anomalies = <AnomaliesACorriger lignes={lignesAnomalies(donnees.employes, donnees.maintenant.jour)} destination={destination} />;
  return <StatistiquesPresence donnees={donnees} periode={periode} derniers={panneau} anomalies={anomalies} demandes={await demandes} />;
}

function SqueletteTableauDeBord() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">{TEXTES_ESPACE.chargement}</span>
      <div className="h-20 animate-pulse rounded-xl bg-canevas motion-reduce:animate-none" aria-hidden="true" />
    </div>
  );
}

async function ContenuTableauDeBord({ searchParams }: { searchParams: ParametresRecherche }) {
  const utilisateur = await obtenirUtilisateurPourEspace();
  return (
    <>
      <BanniereAccueil nom={utilisateur.nom} />

      {utilisateur.modules.length === 0 && !utilisateur.signeDesDemandes && (
        <p className="rounded-xl border border-bordure bg-surface p-5 text-base text-texte shadow-carte">{TEXTES_ESPACE.aucunModule}</p>
      )}

      {/* Présence : statistiques réelles, pour tout compte qui a au moins une page du module. */}
      {aAccesAuModule(utilisateur, "presence") && (
        <Suspense fallback={<SqueletteStatistiques />}>
          <StatistiquesDuTableau searchParams={searchParams} utilisateur={utilisateur} />
        </Suspense>
      )}

      {/* Signataire sans le module Présence : la carte des demandes seule. */}
      {!aAccesAuModule(utilisateur, "presence") && utilisateur.signeDesDemandes && (
        <Suspense fallback={null}>
          <DemandesSeules utilisateur={utilisateur} />
        </Suspense>
      )}
    </>
  );
}

async function DemandesSeules({ utilisateur }: { utilisateur: UtilisateurConnecte }) {
  return <div className="rounded-xl border border-bordure bg-surface p-4 shadow-carte">{await carteDemandesAValider(utilisateur)}</div>;
}
