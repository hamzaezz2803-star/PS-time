import { CircleCheck, CircleSlash, KeyRound, ShieldCheck, UserCog } from "lucide-react";
import { Pastille } from "@/components/ui/pastille";
import { TEXTES_UTILISATEURS as textes } from "@/lib/textes/utilisateurs";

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
