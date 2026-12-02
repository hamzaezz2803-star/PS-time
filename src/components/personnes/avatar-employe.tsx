import { initiales } from "@/lib/formats";
import { cn } from "@/lib/utils";

const TAILLES = {
  petite: "size-8 rounded-md text-sm",
  grande: "size-20 rounded-xl text-2xl",
} as const;

/**
 * Initiales de l'employé. La photo de profil n'est plus affichée (réunion du 01/12/2026) ;
 * une photo déjà enregistrée reste en base (table photos_employes).
 */
export function AvatarEmploye({ nomComplet, taille = "petite" }: { nomComplet: string; taille?: keyof typeof TAILLES }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center bg-ciel font-semibold text-marine", TAILLES[taille])} aria-hidden="true">
      {initiales(nomComplet)}
    </span>
  );
}
