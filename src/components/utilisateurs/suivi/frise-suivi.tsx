import Link from "next/link";
import { ArrowUpRight, History } from "lucide-react";
import { titreJour } from "@/components/historique/liste-historique";
import { STYLES_ACTIONS } from "@/components/historique/styles-actions";
import { FriseChronologique, type ElementFrise } from "@/components/ui/frise-chronologique";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { formaterHeure } from "@/lib/formats";
import { jourDansFuseau } from "@/lib/metier/dates";
import { grouperParJour } from "@/lib/metier/historique";
import { TEXTES_HISTORIQUE } from "@/lib/textes/historique";
import { TEXTES_UTILISATEURS } from "@/lib/textes/utilisateurs";
import type { EntreeHistorique } from "@/types";

const textes = TEXTES_UTILISATEURS.suivi;

function versElement(entree: EntreeHistorique, estPremier: boolean): ElementFrise {
  const { Icone, plein } = STYLES_ACTIONS[entree.action];
  return {
    id: entree.id,
    titre: TEXTES_HISTORIQUE.phrase(entree, entree.auteurNom),
    date: formaterHeure(entree.creeLe),
    dateIso: entree.creeLe.toISOString(),
    Icone,
    teinte: plein,
    estMiseEnAvant: estPremier,
    details: (
      <>
        <span aria-hidden="true">·</span>
        <span>{TEXTES_HISTORIQUE.actions[entree.action]}</span>
        <span aria-hidden="true">·</span>
        <span>{TEXTES_HISTORIQUE.modules[entree.module]}</span>
      </>
    ),
    lien: entree.lien ? { href: entree.lien, libelle: TEXTES_HISTORIQUE.liste.ouvrirPage(TEXTES_HISTORIQUE.modules[entree.module]) } : undefined,
  };
}

/** Dernières actions du compte en frise chronologique, regroupées par jour (la plus récente mise en avant). */
export function FriseSuivi({ entrees, total, lienHistorique, aujourdhui }: { entrees: EntreeHistorique[]; total: number; lienHistorique: string; aujourdhui: string }) {
  const premier = entrees[0]?.id;
  return (
    <section aria-labelledby="titre-dernieres-actions" className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titre-dernieres-actions" className="flex items-baseline gap-2 text-base font-semibold text-marine">
          {textes.dernieresActions}
          <span className="text-sm font-medium tabular-nums text-texte-secondaire">{TEXTES_HISTORIQUE.liste.total(total)}</span>
        </h2>
        {total > 0 && (
          <Link
            href={lienHistorique}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-primaire transition-colors duration-150 hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9"
          >
            {textes.toutVoir}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      {entrees.length === 0 ? (
        <p className="flex items-center gap-2 py-6 text-sm text-texte-secondaire">
          <History className="size-4" aria-hidden="true" />
          {textes.aucuneAction}
        </p>
      ) : (
        grouperParJour(entrees, (date) => jourDansFuseau(date, FUSEAU_HORAIRE)).map((groupe) => (
          <div key={groupe.jour} className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-texte-secondaire">
              <span className="capitalize">{titreJour(groupe.jour, aujourdhui)}</span>
            </h3>
            <FriseChronologique elements={groupe.entrees.map((entree) => versElement(entree, entree.id === premier))} />
          </div>
        ))
      )}
    </section>
  );
}
