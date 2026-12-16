import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { CHEMIN_VALIDATION_DEMANDES } from "@/lib/constantes";
import { formaterJourCourt, initiales } from "@/lib/formats";
import { TEXTES_DEMANDES } from "@/lib/textes/demandes-conges";
import type { DemandeConge } from "@/types";

const textes = TEXTES_DEMANDES.tableauDeBord;

/** Période lisible : « 3 janv. » pour un jour, « 3 janv. → 7 janv. » sinon. */
const periode = (debut: string, fin: string) => (debut === fin ? formaterJourCourt(debut) : `${formaterJourCourt(debut)} → ${formaterJourCourt(fin)}`);

/**
 * Demandes de congé qui attendent la signature du compte connecté (titulaire, remplaçant ou super
 * administrateur), les plus anciennes d'abord, dans une zone défilable ; chaque ligne mène à la
 * page Validation des demandes, où l'on accorde ou refuse.
 */
export function DemandesAValider({ demandes }: { demandes: DemandeConge[] }) {
  return (
    <section aria-labelledby="titre-demandes-a-valider" className="flex h-full flex-col gap-3">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h3 id="titre-demandes-a-valider" className="text-base font-semibold text-marine">
          {textes.titre} <span className="ms-1 rounded-md bg-fond px-2 py-0.5 text-sm font-medium tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">{TEXTES_DEMANDES.total(demandes.length)}</span>
        </h3>
        {demandes.length > 0 && (
          <Link href={CHEMIN_VALIDATION_DEMANDES} className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire">
            {textes.toutVoir}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      {demandes.length === 0 ? (
        <p className="rounded-lg bg-fond px-3 py-4 text-sm text-texte-secondaire">{TEXTES_DEMANDES.aucuneAValider}</p>
      ) : (
        // Défilable aussi au clavier.
        <ol tabIndex={0} aria-labelledby="titre-demandes-a-valider" className="flex max-h-[22rem] flex-col overflow-y-auto overscroll-contain pe-1 focus-visible:outline-2 focus-visible:outline-primaire">
          {demandes.map((demande) => (
            <li key={demande.id} className="border-t border-bordure first:border-t-0">
              <Link
                href={CHEMIN_VALIDATION_DEMANDES}
                className="flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5 transition-colors duration-150 hover:bg-fond focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaire"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ciel text-sm font-semibold text-primaire" aria-hidden="true">
                  {initiales(`${demande.prenom} ${demande.nom}`)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold text-texte">{`${demande.prenom} ${demande.nom}`}</span>
                  <span className="truncate text-sm text-texte-secondaire">
                    <span className="font-mono">{demande.evenementCode}</span> {demande.evenementNom}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-sm tabular-nums text-texte-secondaire">
                  <CalendarClock className="size-4" aria-hidden="true" />
                  {periode(demande.debut, demande.fin)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
