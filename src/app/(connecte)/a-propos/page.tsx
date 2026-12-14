import type { Metadata } from "next";
import { Suspense } from "react";
import { AccesTelephone } from "@/components/a-propos/acces-telephone";
import { BandeauApplication, FonctionsApplication } from "@/components/a-propos/fiche-application";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { lireAccesTelephone } from "@/lib/donnees/acces-telephone";
import { lireEntreprise } from "@/lib/donnees/entreprise";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { TEXTES_A_PROPOS } from "@/lib/textes/a-propos";
import { version } from "../../../../package.json";

export const metadata: Metadata = { title: TEXTES_A_PROPOS.titrePage };

export default function PageAPropos() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <EnTetePage titre={TEXTES_A_PROPOS.titrePage} />
      <Suspense fallback={<Chargement message={TEXTES_A_PROPOS.chargement} />}>
        <ContenuAPropos />
      </Suspense>
    </div>
  );
}

/** Nom de l'entreprise, facultatif : la page reste utile si la base ne répond pas. */
async function lireNomEntreprise(): Promise<string | null> {
  try {
    return (await lireEntreprise())?.nom ?? null;
  } catch (erreur) {
    console.error("Échec de la lecture de l'entreprise", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return null;
  }
}

async function ContenuAPropos() {
  await obtenirUtilisateurPourEspace();
  const [entreprise, acces] = await Promise.all([lireNomEntreprise(), lireAccesTelephone()]);
  return (
    <div className="overflow-hidden rounded-2xl border border-bordure bg-surface shadow-carte">
      <BandeauApplication version={version} entreprise={entreprise} />
      <div className="grid divide-y divide-bordure lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-y-0">
        <AccesTelephone acces={acces} />
        <FonctionsApplication />
      </div>
    </div>
  );
}
