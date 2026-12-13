import type { Metadata } from "next";
import { OngletsNiveaux } from "@/components/niveaux/onglets-niveaux";
import { CadrePageProgramme, refusSiNonAutorise } from "@/components/programme/cadre-page-programme";
import { MessageErreur } from "@/components/ui/message-erreur";
import { listerDepartements, listerIdsEmployesEnPoste } from "@/lib/donnees/departements";
import { compterEmployesParDepartement } from "@/lib/donnees/employes";
import { listerEmployesSelection } from "@/lib/donnees/groupes";
import { listerNiveaux } from "@/lib/donnees/niveaux";
import { listerOptionsSites } from "@/lib/donnees/sites";
import { TEXTES_NIVEAUX as textes } from "@/lib/textes/niveaux";

export const metadata: Metadata = { title: textes.titrePage };

/** Administration > Niveaux / Organisation : arbre des unités et types de niveaux. */
export default function PageNiveaux() {
  return (
    <CadrePageProgramme titre={textes.titrePage} chargement={textes.chargement}>
      <ContenuNiveaux />
    </CadrePageProgramme>
  );
}

const charger = () =>
  Promise.all([listerDepartements(), listerNiveaux(), compterEmployesParDepartement(), listerEmployesSelection(), listerIdsEmployesEnPoste(), listerOptionsSites()]);

async function ContenuNiveaux() {
  const refus = await refusSiNonAutorise("departements");
  if (refus) return refus;
  let donnees: Awaited<ReturnType<typeof charger>>;
  try {
    donnees = await charger();
  } catch (erreur) {
    console.error("Échec de la lecture de l'organisation", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <MessageErreur message={textes.echecLecture} className="text-base" />;
  }
  const [unites, niveaux, nombresEmployes, employes, idsEnPoste, sites] = donnees;
  const enPoste = new Set(idsEnPoste);
  return (
    <OngletsNiveaux
      unites={unites}
      niveaux={niveaux}
      nombresEmployes={nombresEmployes}
      employes={employes.filter(({ id }) => enPoste.has(id))}
      sites={sites}
    />
  );
}
