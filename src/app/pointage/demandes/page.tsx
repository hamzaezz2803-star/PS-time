import type { Metadata } from "next";
import { Suspense } from "react";
import { GestionDemandes } from "@/components/demandes-conges/gestion-demandes";
import { MesDemandes } from "@/components/demandes-conges/mes-demandes";
import { CadreEmploye } from "@/components/espace/cadre-employe";
import { Chargement } from "@/components/ui/chargement";
import { DEMANDES_PAR_PAGE } from "@/lib/constantes";
import { listerEvenementsSaisissables } from "@/lib/donnees/absences";
import { compterDemandes, listerDemandes } from "@/lib/donnees/demandes-conges";
import { obtenirEmployeConnecte } from "@/lib/donnees/session";
import { lirePage } from "@/lib/metier/pagination";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";

export const metadata: Metadata = { title: textes.mesDemandes.titrePage };

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

/** Espace de l'employé : ses demandes de congé, leur avancement, et une nouvelle demande. */
export default function PageMesDemandes({ searchParams }: { searchParams: ParametresRecherche }) {
  return (
    <CadreEmploye actif="demandes">
      <h1 className="text-2xl font-bold text-marine">{textes.mesDemandes.titrePage}</h1>
      <Suspense fallback={<Chargement message={textes.chargement} />}>
        <ContenuMesDemandes searchParams={searchParams} />
      </Suspense>
    </CadreEmploye>
  );
}

async function ContenuMesDemandes({ searchParams }: { searchParams: ParametresRecherche }) {
  // Employé lu dans la session : il ne voit que ses propres demandes.
  const { employeId } = await obtenirEmployeConnecte();
  const [total, evenements, parametres] = await Promise.all([compterDemandes(employeId), listerEvenementsSaisissables(true), searchParams]);
  const nombrePages = Math.max(1, Math.ceil(total / DEMANDES_PAR_PAGE));
  const page = lirePage(parametres.page, nombrePages);
  return (
    <GestionDemandes employes={null} evenements={evenements}>
      <MesDemandes demandes={await listerDemandes(page, DEMANDES_PAR_PAGE, employeId)} total={total} page={page} nombrePages={nombrePages} />
    </GestionDemandes>
  );
}
