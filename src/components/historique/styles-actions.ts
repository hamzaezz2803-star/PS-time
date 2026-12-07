import { Download, LogIn, LogOut, Pencil, Plus, Trash2, type LucideIcon } from "lucide-react";
import type { ActionHistorique } from "@/lib/metier/historique";

/** Icône et teintes (pastille, bulle claire, pastille pleine de la frise) de chaque type d'action (toujours accompagnées du libellé : jamais la couleur seule). */
export const STYLES_ACTIONS: Record<ActionHistorique, { Icone: LucideIcon; pastille: string; bulle: string; plein: string }> = {
  creation: { Icone: Plus, pastille: "bg-succes/5 text-succes ring-succes/25", bulle: "bg-succes/10 text-succes ring-succes/20", plein: "bg-succes text-sur-couleur" },
  modification: { Icone: Pencil, pastille: "bg-ciel text-primaire ring-primaire/20", bulle: "bg-ciel text-primaire ring-primaire/15", plein: "bg-primaire text-sur-couleur" },
  suppression: { Icone: Trash2, pastille: "bg-erreur/5 text-erreur ring-erreur/25", bulle: "bg-erreur/10 text-erreur ring-erreur/20", plein: "bg-erreur text-sur-couleur" },
  connexion: { Icone: LogIn, pastille: "bg-fond text-marine ring-bordure", bulle: "bg-canevas text-marine ring-bordure", plein: "bg-marine text-sur-couleur" },
  deconnexion: { Icone: LogOut, pastille: "bg-fond text-texte-secondaire ring-bordure", bulle: "bg-canevas text-texte-secondaire ring-bordure", plein: "border border-bordure bg-canevas text-texte-secondaire" },
  export: { Icone: Download, pastille: "bg-attention/5 text-attention ring-attention/25", bulle: "bg-attention/10 text-attention ring-attention/20", plein: "bg-attention text-sur-couleur" },
};
