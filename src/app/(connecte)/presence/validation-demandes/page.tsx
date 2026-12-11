import type { Metadata } from "next";
import { ValidationDemandes } from "@/components/demandes-conges/validation-demandes";
import { CadrePageProgramme } from "@/components/programme/cadre-page-programme";
import { MessageErreur } from "@/components/ui/message-erreur";
import { DEMANDES_A_VALIDER_MAX } from "@/lib/constantes";
import { listerDemandesAValider } from "@/lib/donnees/demandes-conges";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { niveauxValidables } from "@/lib/metier/demandes-conges";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";

export const metadata: Metadata = { title: textes.titreValidation };

export default function PageValidationDemandes() {
  return (
    <CadrePageProgramme titre={textes.titreValidation} chargement={textes.chargement}>
      <ContenuValidation />
    </CadrePageProgramme>
  );
}

async function ContenuValidation() {
  // Niveaux lus dans la session : chaque compte ne voit que les demandes qui attendent un de ses niveaux.
  const niveaux = niveauxValidables(await obtenirUtilisateurPourEspace());
  if (niveaux.length === 0) return <MessageErreur message={textes.droitsValidation} className="text-base" />;
  const demandes = await listerDemandesAValider(niveaux, DEMANDES_A_VALIDER_MAX);
  return <ValidationDemandes demandes={demandes} />;
}
