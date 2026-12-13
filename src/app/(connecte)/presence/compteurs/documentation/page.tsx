import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentationCompteurs } from "@/components/compteurs/documentation/documentation-compteurs";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { listerCompteurs } from "@/lib/donnees/compteurs";
import { listerCodesCompteurs } from "@/lib/donnees/compteurs-contexte";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { peutAcceder } from "@/lib/metier/droits";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import { TEXTES_DOCUMENTATION_COMPTEURS as textes } from "@/lib/textes/documentation-compteurs";

export const metadata: Metadata = { title: textes.titrePage };

export default function PageDocumentationCompteurs() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <EnTetePage titre={textes.titrePage} />
      <Suspense fallback={<Chargement message={textes.chargement} />}>
        <Contenu />
      </Suspense>
    </div>
  );
}

async function Contenu() {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutAcceder(utilisateur, "compteurs")) return <MessageErreur message={TEXTES_COMPTEURS.droits} className="text-base" />;
  const [compteurs, evenements] = await Promise.all([listerCompteurs(), listerCodesCompteurs()]);
  return <DocumentationCompteurs compteurs={compteurs} evenements={evenements} />;
}
