import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ChoixPeriode } from "@/components/ui/choix-periode";
import { CHEMIN_SUIVI_UTILISATEUR, CHEMIN_UTILISATEURS, SUIVI_PERIODES_JOURS } from "@/lib/constantes";
import type { SuiviCompte } from "@/lib/donnees/suivi-utilisateurs";
import { formaterDate, initiales } from "@/lib/formats";
import { TEXTES_UTILISATEURS } from "@/lib/textes/utilisateurs";
import { EtatCompte, PointEnLigne, RoleCompte } from "../pastilles-compte";

const textes = TEXTES_UTILISATEURS.suivi;

/** Identité du compte suivi (nom, identifiant, rôle, état), retour à la liste et choix de la période. */
export function EnteteSuivi({ compte, estEnLigne, jours }: { compte: SuiviCompte["compte"]; estEnLigne: boolean; jours: number }) {
  return (
    <div className="flex flex-col gap-4">
      <Link
        href={CHEMIN_UTILISATEURS}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-primaire transition-colors duration-150 hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {textes.retour}
      </Link>
      <div className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-bandeau text-lg font-semibold text-white" aria-hidden="true">
            {initiales(compte.nomComplet)}
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-xl font-bold text-marine">{textes.titre(compte.nomComplet)}</h1>
              <PointEnLigne estEnLigne={estEnLigne} avecTexte />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-texte-secondaire">
              <span className="font-mono">{compte.identifiant}</span>
              <RoleCompte compte={compte} />
              <EtatCompte compte={compte} />
              <span className="tabular-nums">{textes.creeLe(formaterDate(compte.creeLe))}</span>
            </div>
          </div>
        </div>
        <ChoixPeriode
          periodes={SUIVI_PERIODES_JOURS}
          periode={jours}
          lien={(choix) => `${CHEMIN_SUIVI_UTILISATEUR(compte.id)}&jours=${choix}`}
          libelle={textes.periode}
          texte={textes.joursPeriode}
        />
      </div>
    </div>
  );
}
