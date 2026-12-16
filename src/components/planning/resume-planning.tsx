import { initiales } from "@/lib/formats";

/**
 * Employé ou équipe affiché, sur une seule ligne. Les chiffres de la période (jours planifiés,
 * théorique, réalisé...) ont été retirés pour gagner de la place (16/12/2026, demande du responsable).
 */
export function ResumePlanning({ titre, sousTitre }: { titre: string; sousTitre: string }) {
  return (
    <section className="flex items-center gap-3 rounded-xl border border-bordure bg-surface px-3 py-2 shadow-carte">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bandeau text-sm font-bold text-white" aria-hidden="true">
        {initiales(titre)}
      </span>
      <h2 className="text-base font-semibold text-marine">{titre}</h2>
      <p className="text-sm text-texte-secondaire">{sousTitre}</p>
    </section>
  );
}
