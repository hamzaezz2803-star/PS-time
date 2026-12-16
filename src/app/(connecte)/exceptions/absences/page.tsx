import type { Metadata } from "next";
import { GestionAbsences } from "@/components/absences/gestion-absences";
import { ListeAbsences } from "@/components/absences/liste-absences";
import { CadrePageProgramme, refusSiNonAutorise } from "@/components/programme/cadre-page-programme";
import { ABSENCES_PAR_PAGE, CHEMIN_ABSENCES } from "@/lib/constantes";
import { compterAbsences, listerAbsences, listerEvenementsSaisissables } from "@/lib/donnees/absences";
import { listerDepartements } from "@/lib/donnees/departements";
import { listerEmployesSelection, listerGroupes } from "@/lib/donnees/groupes";
import { lirePage } from "@/lib/metier/pagination";
import { TEXTES_ABSENCES as textes } from "@/lib/textes/absences";
import { lireRechercheAbsences } from "@/lib/validation/absence";

export const metadata: Metadata = { title: textes.titrePage };

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

export default function PageAbsences({ searchParams }: { searchParams: ParametresRecherche }) {
  return (
    <CadrePageProgramme titre={textes.titrePage} chargement={textes.chargement}>
      <ContenuAbsences searchParams={searchParams} />
    </CadrePageProgramme>
  );
}

async function ContenuAbsences({ searchParams }: { searchParams: ParametresRecherche }) {
  // Présence > Saisie des événements. Noms d'employés et motifs d'absence : page accordée seulement.
  const refus = await refusSiNonAutorise("absences");
  if (refus) return refus;

  const parametres = await searchParams;
  const recherche = lireRechercheAbsences(parametres);
  // Aucune saisie lue ni affichée tant qu'aucun employé n'est cherché (demande du responsable du 16/12/2026).
  const attendEmploye = recherche.employe === "";
  const [total, employes, groupes, departements, evenements] = await Promise.all([
    attendEmploye ? 0 : compterAbsences(recherche),
    listerEmployesSelection(),
    listerGroupes(),
    listerDepartements(),
    listerEvenementsSaisissables(),
  ]);
  const nombrePages = Math.max(1, Math.ceil(total / ABSENCES_PAR_PAGE));
  const page = lirePage(parametres.page, nombrePages);
  const absences = attendEmploye ? [] : await listerAbsences(page, ABSENCES_PAR_PAGE, recherche);

  return (
    <GestionAbsences absences={absences} employes={employes} groupes={groupes.map(({ id, nom }) => ({ id, nom }))} departements={departements} evenements={evenements}>
      <ListeAbsences absences={absences} total={total} page={page} nombrePages={nombrePages} recherche={recherche} chemin={CHEMIN_ABSENCES} attendEmploye={attendEmploye} />
    </GestionAbsences>
  );
}
