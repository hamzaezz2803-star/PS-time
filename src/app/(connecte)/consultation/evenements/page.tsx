import type { Metadata } from "next";
import { ListeAbsences } from "@/components/absences/liste-absences";
import { CadrePageProgramme, refusSiNonAutorise } from "@/components/programme/cadre-page-programme";
import { ABSENCES_PAR_PAGE, CHEMIN_CONSULTATION_EVENEMENTS } from "@/lib/constantes";
import { compterAbsences, listerAbsences } from "@/lib/donnees/absences";
import { lirePage } from "@/lib/metier/pagination";
import { TEXTES_CONSULTATION_EVENEMENTS as textes } from "@/lib/textes/absences";
import { lireRechercheAbsences } from "@/lib/validation/absence";

export const metadata: Metadata = { title: textes.titrePage };

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

/** Consultation > Événements : les événements saisis, filtrés par employé et période, en lecture seule. */
export default function PageConsultationEvenements({ searchParams }: { searchParams: ParametresRecherche }) {
  return (
    <CadrePageProgramme titre={textes.titrePage} chargement={textes.chargement}>
      <ContenuConsultation searchParams={searchParams} />
    </CadrePageProgramme>
  );
}

async function ContenuConsultation({ searchParams }: { searchParams: ParametresRecherche }) {
  const refus = await refusSiNonAutorise("consultation_evenements");
  if (refus) return refus;

  const parametres = await searchParams;
  // Le filtre par jour appartient à la saisie : ici, seulement l'employé et la période.
  const recherche = { ...lireRechercheAbsences(parametres), jour: null };
  // Aucune liste tant qu'aucun employé n'est cherché (demande du responsable du 11/12/2026).
  if (recherche.employe === "") {
    return <ListeAbsences absences={[]} total={0} page={1} nombrePages={1} recherche={recherche} chemin={CHEMIN_CONSULTATION_EVENEMENTS} lectureSeule attendEmploye />;
  }
  const total = await compterAbsences(recherche);
  const nombrePages = Math.max(1, Math.ceil(total / ABSENCES_PAR_PAGE));
  const page = lirePage(parametres.page, nombrePages);
  const absences = await listerAbsences(page, ABSENCES_PAR_PAGE, recherche);

  return <ListeAbsences absences={absences} total={total} page={page} nombrePages={nombrePages} recherche={recherche} chemin={CHEMIN_CONSULTATION_EVENEMENTS} lectureSeule />;
}
