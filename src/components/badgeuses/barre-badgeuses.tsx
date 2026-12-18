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
  const outils: { action: ActionBadgeuses; libelle: string; Icone: LucideIcon; estActif: boolean; estDanger?: boolean }[] = [
    // Autoriser tant qu'une badgeuse cochée ne l'est pas ; sinon, retirer.
    toutesAutorisees
      ? { action: "retirer", libelle: textes.retirer, Icone: ShieldOff, estActif: true }
      : { action: "autoriser", libelle: textes.autoriser, Icone: ShieldCheck, estActif: !aucune },
    { action: "envoyer", libelle: textes.envoi.bouton, Icone: UserPlus, estActif: toutesAutorisees },
    // Une Hikvision est lue directement par PS Time : pas besoin qu'elle ait appelé.
    { action: "relire", libelle: textes.relire, Icone: RefreshCw, estActif: toutesAutorisees && selection.every((badgeuse) => badgeuse.estEnLigne || badgeuse.marque === "hikvision") },
    { action: "effacer", libelle: textes.effacer, Icone: Eraser, estActif: selection.some((badgeuse) => badgeuse.commandesEnAttente > 0 || badgeuse.changementAdresse !== null) },
    { action: "supprimer", libelle: textes.supprimer, Icone: Trash2, estActif: !aucune, estDanger: true },
  ];
  return (
    <div role="toolbar" aria-label={textes.outils} className="flex flex-wrap items-center gap-1 px-2 py-2 sm:px-3">
      {outils.map(({ action, libelle, Icone, estActif, estDanger }) => (
        <button
          key={action}
          type="button"
          onClick={() => onAction(action)}
          disabled={!estActif || estOccupe}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-texte transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primaire disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-9",
            estDanger ? "enabled:hover:bg-erreur/5 enabled:hover:text-erreur" : "enabled:hover:bg-ciel enabled:hover:text-primaire",
          )}
        >
          <Icone className="size-4" aria-hidden="true" />
          {libelle}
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
