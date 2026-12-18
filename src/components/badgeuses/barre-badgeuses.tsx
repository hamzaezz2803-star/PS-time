import { Eraser, RefreshCw, ShieldCheck, ShieldOff, Trash2, UserPlus, type LucideIcon } from "lucide-react";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import { cn } from "@/lib/utils";
import type { BadgeuseConnue } from "@/types";

const { connues: textes } = TEXTES_APPAREILS;

export type ActionBadgeuses = "autoriser" | "retirer" | "envoyer" | "relire" | "effacer" | "supprimer";

/** Barre d'outils du tableau : chaque bouton s'active selon les badgeuses cochées. */
export function BarreBadgeuses({ selection, estOccupe, onAction }: { selection: readonly BadgeuseConnue[]; estOccupe: boolean; onAction: (action: ActionBadgeuses) => void }) {
  const aucune = selection.length === 0;
  const toutesAutorisees = !aucune && selection.every((badgeuse) => badgeuse.estAutorisee);
  const toutesEnLigne = toutesAutorisees && selection.every((badgeuse) => badgeuse.estEnLigne);
  // Envoi des employés et relecture parlent le protocole ZKTeco.
  const autreMarque = selection.some((badgeuse) => badgeuse.marque !== "zkteco");
  const raisonMarque = autreMarque ? TEXTES_APPAREILS.zktecoSeulement : undefined;
  const outils: { action: ActionBadgeuses; libelle: string; Icone: LucideIcon; estActif: boolean; estDanger?: boolean; raison?: string }[] = [
    // Autoriser tant qu'une badgeuse cochée ne l'est pas ; sinon, retirer.
    toutesAutorisees
      ? { action: "retirer", libelle: textes.retirer, Icone: ShieldOff, estActif: true }
      : { action: "autoriser", libelle: textes.autoriser, Icone: ShieldCheck, estActif: !aucune },
    { action: "envoyer", libelle: textes.envoi.bouton, Icone: UserPlus, estActif: toutesAutorisees && !autreMarque, raison: raisonMarque },
    { action: "relire", libelle: textes.relire, Icone: RefreshCw, estActif: toutesEnLigne && !autreMarque, raison: raisonMarque },
    { action: "effacer", libelle: textes.effacer, Icone: Eraser, estActif: selection.some((badgeuse) => badgeuse.commandesEnAttente > 0 || badgeuse.changementAdresse !== null) },
    { action: "supprimer", libelle: textes.supprimer, Icone: Trash2, estActif: !aucune, estDanger: true },
  ];
  return (
    <div role="toolbar" aria-label={textes.outils} className="flex flex-wrap items-center gap-1 px-2 py-2 sm:px-3">
      {outils.map(({ action, libelle, Icone, estActif, estDanger, raison }) => (
        <button
          key={action}
          type="button"
          onClick={() => onAction(action)}
          disabled={!estActif || estOccupe}
          title={raison}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-texte transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primaire disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-9",
            estDanger ? "enabled:hover:bg-erreur/5 enabled:hover:text-erreur" : "enabled:hover:bg-ciel enabled:hover:text-primaire",
          )}
        >
          <Icone className="size-4" aria-hidden="true" />
          {libelle}
          {raison && <span className="sr-only"> ({raison})</span>}
        </button>
      ))}
      {!aucune && (
        <span className="ms-auto px-2 text-sm tabular-nums text-texte-secondaire" aria-live="polite">
          {textes.selection(selection.length)}
        </span>
      )}
    </div>
  );
}
