import type { Metadata } from "next";
import { GestionDemandes } from "@/components/demandes-conges/gestion-demandes";
import { ListeDemandes } from "@/components/demandes-conges/liste-demandes";
import { CadrePageProgramme, refusSiNonAutorise } from "@/components/programme/cadre-page-programme";
import { DEMANDES_PAR_PAGE } from "@/lib/constantes";
import { listerEvenementsSaisissables } from "@/lib/donnees/absences";
import { compterDemandes, listerDemandes } from "@/lib/donnees/demandes-conges";
import { listerEmployesSelection } from "@/lib/donnees/groupes";
import { lirePage } from "@/lib/metier/pagination";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";

export const metadata: Metadata = { title: textes.titrePage };

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

export default function PageDemandesConges({ searchParams }: { searchParams: ParametresRecherche }) {
  return (
    <CadrePageProgramme titre={textes.titrePage} chargement={textes.chargement}>
      <ContenuDemandes searchParams={searchParams} />
    </CadrePageProgramme>
  );
}

async function ContenuDemandes({ searchParams }: { searchParams: ParametresRecherche }) {
  const refus = await refusSiNonAutorise("demandes_conges");
  if (refus) return refus;

  const parametres = await searchParams;
  const [total, employes, evenements] = await Promise.all([compterDemandes(), listerEmployesSelection(), listerEvenementsSaisissables()]);
  const nombrePages = Math.max(1, Math.ceil(total / DEMANDES_PAR_PAGE));
  const page = lirePage(parametres.page, nombrePages);
  const demandes = await listerDemandes(page, DEMANDES_PAR_PAGE);

  return (
    <GestionDemandes employes={employes} evenements={evenements}>
      <ListeDemandes demandes={demandes} total={total} page={page} nombrePages={nombrePages} />
    </GestionDemandes>
  );
}
