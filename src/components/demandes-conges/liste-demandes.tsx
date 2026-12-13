import { CalendarDays } from "lucide-react";
import { decrirePeriode } from "@/components/absences/periode-absence";
import { BoutonSupprimerSaisie } from "@/components/liste/gestion-saisie";
import { PaginationListe } from "@/components/liste/pagination-liste";
import { AvatarEmploye } from "@/components/personnes/avatar-employe";
import { CHEMIN_DEMANDES_CONGES } from "@/lib/constantes";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";
import type { DemandeConge } from "@/types";
import { StatutDemande, SuiviSignatures } from "./statut-demande";

/** Événement, période et remarque d'une demande. */
export function EvenementDemande({ demande }: { demande: DemandeConge }) {
  return (
    <>
      <span className="text-sm text-texte">
        <span className="mr-2 rounded-md bg-bandeau px-1.5 py-0.5 font-mono font-semibold text-white">{demande.evenementCode}</span>
        {demande.evenementNom} · <span className="tabular-nums">{decrirePeriode({ debut: demande.debut, fin: demande.fin, debutMinutes: null, finMinutes: null })}</span>
      </span>
      {demande.remarque && <span className="break-words text-sm text-texte-secondaire">{demande.remarque}</span>}
    </>
  );
}

/** Employé, événement et période d'une demande (partagé avec la validation). */
export function ResumeDemande({ demande }: { demande: DemandeConge }) {
  const nomComplet = `${demande.prenom} ${demande.nom}`;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="flex items-center gap-3 font-medium text-texte">
        <AvatarEmploye nomComplet={nomComplet} />
        <span className="truncate">{nomComplet}</span>
        <span className="font-mono text-sm tabular-nums text-marine">{demande.matricule}</span>
      </span>
      <EvenementDemande demande={demande} />
      {demande.creeParNom && <span className="text-sm text-texte-secondaire">{textes.creeePar(demande.creeParNom)}</span>}
    </div>
  );
}

/** Liste paginée des demandes, de la plus récente à la plus ancienne ; une demande en attente peut être annulée. */
export function ListeDemandes({ demandes, total, page, nombrePages }: { demandes: DemandeConge[]; total: number; page: number; nombrePages: number }) {
  const c = textes.colonnes;
  return (
    <section className="overflow-hidden rounded-xl border border-bordure bg-surface shadow-carte" aria-labelledby="titre-demandes">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-bordure px-4 py-3.5 sm:px-5">
        <h2 id="titre-demandes" className="text-base font-semibold text-marine">{textes.titreListe}</h2>
        <span className="rounded-md bg-fond px-2 py-0.5 text-sm font-medium tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">{textes.total(total)}</span>
      </div>
      {demandes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-ciel text-primaire"><CalendarDays className="size-6" aria-hidden="true" /></span>
          <p className="text-base font-semibold text-texte">{textes.aucuneDemande}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="border-b border-bordure bg-fond/70 text-texte-secondaire">
              <tr>
                {[c.employe, c.statut, c.suivi].map((titre) => <th key={titre} scope="col" className="px-5 py-3 font-semibold">{titre}</th>)}
                <th scope="col" className="px-5 py-3"><span className="sr-only">{c.actions}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bordure">
              {demandes.map((demande) => (
                <tr key={demande.id} className="align-top transition-colors duration-150 hover:bg-fond">
                  <td className="px-5 py-3"><ResumeDemande demande={demande} /></td>
                  <td className="px-5 py-3"><StatutDemande demande={demande} /></td>
                  <td className="px-5 py-3"><SuiviSignatures etapes={demande.etapes} /></td>
                  <td className="px-3 py-2 text-right">
                    {demande.statut === "en_attente" && <BoutonSupprimerSaisie id={demande.id} nom={`${demande.prenom} ${demande.nom}`} libelle={textes.supprimer(`${demande.prenom} ${demande.nom}`)} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PaginationListe page={page} nombrePages={nombrePages} lienPage={(numero) => `${CHEMIN_DEMANDES_CONGES}?page=${numero}`} textes={textes} />
    </section>
  );
}
