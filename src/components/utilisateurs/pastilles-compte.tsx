import { CircleCheck, CircleSlash, KeyRound, ShieldCheck, UserCog } from "lucide-react";
import { Pastille } from "@/components/ui/pastille";
import { TEXTES_UTILISATEURS as textes } from "@/lib/textes/utilisateurs";
import { cn } from "@/lib/utils";

type Compte = { estSuperAdmin: boolean; estActif: boolean; doitChangerMotDePasse: boolean };

export function RoleCompte({ compte }: { compte: Pick<Compte, "estSuperAdmin"> }) {
  return compte.estSuperAdmin ? (
    <Pastille Icone={ShieldCheck}>{textes.roles.superAdmin}</Pastille>
  ) : (
    <Pastille ton="neutre" Icone={UserCog}>{textes.roles.admin}</Pastille>
  );
}

export function EtatCompte({ compte }: { compte: Omit<Compte, "estSuperAdmin"> }) {
  if (!compte.estActif) return <Pastille ton="attention" Icone={CircleSlash}>{textes.etats.desactive}</Pastille>;
  if (compte.doitChangerMotDePasse) return <Pastille ton="neutre" Icone={KeyRound}>{textes.etats.motDePasseProvisoire}</Pastille>;
  return <Pastille ton="succes" Icone={CircleCheck}>{textes.etats.actif}</Pastille>;
}

/**
 * Point vert (en ligne) ou rouge (hors ligne). Le texte est lu par les lecteurs d'écran et montré
 * au survol, ou écrit à côté avec `avecTexte` (page de suivi).
 */
export function PointEnLigne({ estEnLigne, avecTexte = false }: { estEnLigne: boolean; avecTexte?: boolean }) {
  const libelle = estEnLigne ? textes.activite.enLigne : textes.activite.horsLigne;
  return (
    <span title={libelle} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-texte">
      <span className={cn("size-2.5 rounded-full ring-2 ring-surface", estEnLigne ? "bg-succes" : "bg-erreur")} aria-hidden="true" />
      <span className={avecTexte ? undefined : "sr-only"}>{libelle}</span>
    </span>
  );
}
