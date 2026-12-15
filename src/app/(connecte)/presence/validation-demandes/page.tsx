import type { Metadata } from "next";
import { MonRemplacant } from "@/components/demandes-conges/mon-remplacant";
import { ValidationDemandes } from "@/components/demandes-conges/validation-demandes";
import { CadrePageProgramme } from "@/components/programme/cadre-page-programme";
import { MessageErreur } from "@/components/ui/message-erreur";
import { DEMANDES_A_VALIDER_MAX } from "@/lib/constantes";
import { listerMesRemplacements } from "@/lib/donnees/remplacements";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { lireValidateur } from "@/lib/donnees/signataires";
import { listerDemandesAValider } from "@/lib/donnees/signatures-demandes";
import { listerResponsablesPossibles } from "@/lib/donnees/utilisateurs";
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
  // Compte lu dans la session : chacun ne voit que les demandes qui attendent sa signature.
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.signeDesDemandes) return <MessageErreur message={textes.droitsValidation} className="text-base" />;
  const validateur = await lireValidateur(utilisateur);
  const [demandes, remplacements, comptes] = await Promise.all([
    listerDemandesAValider(validateur, DEMANDES_A_VALIDER_MAX),
    listerMesRemplacements(utilisateur.id),
    listerResponsablesPossibles(),
  ]);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <ValidationDemandes demandes={demandes} />
      <MonRemplacant
        remplacements={remplacements}
        comptes={comptes.filter(({ id, estActif }) => estActif && id !== utilisateur.id).map(({ id, nom }) => ({ valeur: id, libelle: nom }))}
        jeRemplace={validateur.remplaces.map(({ nom }) => nom)}
      />
    </div>
  );
}
