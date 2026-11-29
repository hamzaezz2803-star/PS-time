import type { Metadata } from "next";
import { Suspense } from "react";
import { FormulaireProfil } from "@/components/profil/formulaire-profil";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { lireProfil, type Profil } from "@/lib/donnees/profil";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { TEXTES_PROFIL } from "@/lib/textes/profil";

export const metadata: Metadata = { title: TEXTES_PROFIL.titrePage };

export default function PageProfil() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <EnTetePage titre={TEXTES_PROFIL.titrePage} />
      <Suspense fallback={<Chargement message={TEXTES_PROFIL.chargement} />}>
        <ContenuProfil />
      </Suspense>
    </div>
  );
}

async function ContenuProfil() {
  const utilisateur = await obtenirUtilisateurPourEspace();
  let profil: Profil | null;
  try {
    profil = await lireProfil(utilisateur.id);
  } catch (erreur) {
    console.error("Échec du chargement du profil", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    profil = null;
  }
  if (!profil) return <MessageErreur message={TEXTES_PROFIL.echecChargement} className="text-base" />;
  return <FormulaireProfil profil={profil} />;
}
