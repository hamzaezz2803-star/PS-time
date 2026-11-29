import type { Metadata } from "next";
import { Suspense } from "react";
import { GestionJoursFeries } from "@/components/jours-feries/gestion-jours-feries";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { listerJoursFeries, type JourFerie } from "@/lib/donnees/jours-feries";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_JOURS_FERIES } from "@/lib/textes/jours-feries";

export const metadata: Metadata = { title: TEXTES_JOURS_FERIES.titrePage };

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

export default function PageJoursFeries({ searchParams }: { searchParams: ParametresRecherche }) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <EnTetePage titre={TEXTES_JOURS_FERIES.titrePage} />
      <Suspense fallback={<Chargement message={TEXTES_JOURS_FERIES.chargement} />}>
        <ContenuJoursFeries searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Année de l'URL (?annee=AAAA, 2000 à 2100), sinon l'année en cours à Casablanca. */
function lireAnnee(valeur: string | string[] | undefined): number {
  const annee = Number(Array.isArray(valeur) ? valeur[0] : valeur);
  return Number.isInteger(annee) && annee >= 2000 && annee <= 2100 ? annee : Number(jourDansFuseau(new Date(), FUSEAU_HORAIRE).slice(0, 4));
}

async function ContenuJoursFeries({ searchParams }: { searchParams: ParametresRecherche }) {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.estSuperAdmin) return <MessageErreur message={TEXTES_JOURS_FERIES.droits} className="text-base" />;
  const annee = lireAnnee((await searchParams).annee);
  let feries: JourFerie[];
  try {
    feries = await listerJoursFeries(annee);
  } catch (erreur) {
    console.error("Échec du chargement des jours fériés", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <MessageErreur message={TEXTES_JOURS_FERIES.echec} className="text-base" />;
  }
  return <GestionJoursFeries key={annee} annee={annee} feries={feries} />;
}
