import type { Metadata } from "next";
import { GestionCircuits } from "@/components/circuits/gestion-circuits";
import { CadrePageProgramme, refusSiNonAutorise } from "@/components/programme/cadre-page-programme";
import { MessageErreur } from "@/components/ui/message-erreur";
import { listerEvenementsSaisissables } from "@/lib/donnees/absences";
import { listerCircuits } from "@/lib/donnees/circuits";
import { listerDepartements } from "@/lib/donnees/departements";
import { listerResponsablesPossibles } from "@/lib/donnees/utilisateurs";
import { TEXTES_CIRCUITS as textes } from "@/lib/textes/circuits";

export const metadata: Metadata = { title: textes.titrePage };

/** Administration > Circuits de validation : qui signe les demandes, et dans quel ordre. */
export default function PageCircuits() {
  return (
    <CadrePageProgramme titre={textes.titrePage} chargement={textes.chargement}>
      <ContenuCircuits />
    </CadrePageProgramme>
  );
}

const charger = () => Promise.all([listerCircuits(), listerDepartements(), listerEvenementsSaisissables(), listerResponsablesPossibles()]);

async function ContenuCircuits() {
  const refus = await refusSiNonAutorise("circuits_validation");
  if (refus) return refus;
  let donnees: Awaited<ReturnType<typeof charger>>;
  try {
    donnees = await charger();
  } catch (erreur) {
    console.error("Échec de la lecture des circuits", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <MessageErreur message={textes.echecLecture} className="text-base" />;
  }
  const [circuits, unites, evenements, comptes] = donnees;
  return <GestionCircuits circuits={circuits} unites={unites} demandes={evenements.map(({ id, code, nom }) => ({ valeur: id, libelle: textes.evenement(code, nom) }))} comptes={comptes} />;
}
