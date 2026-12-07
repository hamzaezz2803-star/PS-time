import Link from "next/link";
import { Activity } from "lucide-react";
import { CHEMIN_SUIVI_UTILISATEUR, SUIVI_JOURS_DEFAUT } from "@/lib/constantes";
import { formaterDate, formaterHeure } from "@/lib/formats";
import { TEXTES_UTILISATEURS } from "@/lib/textes/utilisateurs";
import type { UtilisateurListe } from "@/types";

const textes = TEXTES_UTILISATEURS.activite;

/** Dernière connexion et actions récentes d'un compte, avec le lien vers son suivi détaillé. */
export function ActiviteUtilisateur({ utilisateur }: { utilisateur: UtilisateurListe }) {
  const { derniereConnexion, actionsPeriode } = utilisateur.activite;
  return (
    <span className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 flex-col text-sm">
        <span className="tabular-nums text-texte">
          {derniereConnexion ? textes.derniereConnexion(formaterDate(derniereConnexion), formaterHeure(derniereConnexion)) : textes.jamaisConnecte}
        </span>
        <span className="tabular-nums text-texte-secondaire">{textes.actions(actionsPeriode, SUIVI_JOURS_DEFAUT)}</span>
      </span>
      <Link
        href={CHEMIN_SUIVI_UTILISATEUR(utilisateur.id)}
        aria-label={textes.voirSuiviDe(utilisateur.identifiant)}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-primaire transition-colors duration-150 hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9"
      >
        <Activity className="size-4" aria-hidden="true" />
        {textes.voirSuivi}
      </Link>
    </span>
  );
}
