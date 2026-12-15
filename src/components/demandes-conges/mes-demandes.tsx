import { CalendarDays } from "lucide-react";
import { BoutonSupprimerSaisie } from "@/components/liste/gestion-saisie";
import { PaginationListe } from "@/components/liste/pagination-liste";
import { CHEMIN_MES_DEMANDES } from "@/lib/constantes";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";
import type { DemandeConge } from "@/types";
import { EvenementDemande } from "./liste-demandes";
import { StatutDemande, SuiviSignatures } from "./statut-demande";

/** Demandes de l'employé, une carte par demande (deux colonnes sur ordinateur) ; une demande en attente s'annule. */
export function MesDemandes({ demandes, total, page, nombrePages }: { demandes: DemandeConge[]; total: number; page: number; nombrePages: number }) {
  return (
    <section className="flex flex-col gap-4" aria-labelledby="titre-mes-demandes">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 id="titre-mes-demandes" className="text-lg font-semibold text-marine">{textes.mesDemandes.titreListe}</h2>
        <span className="rounded-md bg-surface px-2 py-0.5 text-sm font-medium tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">{textes.total(total)}</span>
      </div>
      {demandes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-bordure bg-surface px-6 py-12 text-center shadow-carte">
          <span className="flex size-12 items-center justify-center rounded-xl bg-ciel text-primaire"><CalendarDays className="size-6" aria-hidden="true" /></span>
          <p className="text-base font-semibold text-texte">{textes.aucuneDemande}</p>
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {demandes.map((demande) => {
            const periode = textes.libellePeriode(demande.evenementCode, demande.debut, demande.fin);
            return (
              <li key={demande.id} className="flex flex-col gap-3 rounded-xl border border-bordure bg-surface p-4 shadow-carte sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <StatutDemande demande={demande} />
                  {demande.statut === "en_attente" && <BoutonSupprimerSaisie id={demande.id} nom={periode} libelle={textes.mesDemandes.supprimer(periode)} />}
                </div>
                <EvenementDemande demande={demande} />
                <div className="border-t border-bordure pt-3"><SuiviSignatures etapes={demande.etapes} /></div>
              </li>
            );
          })}
        </ul>
      )}
      <PaginationListe page={page} nombrePages={nombrePages} lienPage={(numero) => `${CHEMIN_MES_DEMANDES}?page=${numero}`} textes={textes} />
    </section>
  );
}
