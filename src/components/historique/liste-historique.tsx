import Link from "next/link";
import { ArrowUpRight, History, RotateCcw } from "lucide-react";
import { CHEMIN_HISTORIQUE, FUSEAU_HORAIRE } from "@/lib/constantes";
import { formaterHeure, formaterJour } from "@/lib/formats";
import { ajouterJours } from "@/lib/metier/compteurs/periodes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { grouperParJour } from "@/lib/metier/historique";
import { TEXTES_HISTORIQUE } from "@/lib/textes/historique";
import { cn } from "@/lib/utils";
import type { EntreeHistorique } from "@/types";
import { STYLES_ACTIONS } from "./styles-actions";

const textes = TEXTES_HISTORIQUE.liste;
const MARQUE_AUTEUR = "\u0000";
const PASTILLE = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-medium ring-1 ring-inset";

/** « Aujourd'hui », « Hier », sinon la date (heure de Casablanca). */
export function titreJour(jour: string, aujourdhui: string): string {
  if (jour === aujourdhui) return textes.aujourdhui;
  if (jour === ajouterJours(aujourdhui, -1)) return textes.hier;
  return formaterJour(jour);
}

/** Phrase de l'action avec le nom de l'auteur en gras (le texte vient des fichiers de textes). */
function Phrase({ entree }: { entree: EntreeHistorique }) {
  const [avant, apres] = TEXTES_HISTORIQUE.phrase(entree, MARQUE_AUTEUR).split(MARQUE_AUTEUR);
  return (
    <>
      {avant}
      <strong className="font-semibold text-marine">{entree.auteurNom}</strong>
      {apres}
    </>
  );
}

/**
 * Une action sur une ligne serrée : heure, icône, phrase, puis action et module (à partir de la
 * tablette) et lien vers la page concernée. Sur téléphone, la phrase passe à la ligne.
 */
function Ligne({ entree }: { entree: EntreeHistorique }) {
  const { Icone, pastille, bulle } = STYLES_ACTIONS[entree.action];
  const estSupprime = entree.auteurId === null && entree.auteurIdentifiant !== null;
  const phraseComplete = TEXTES_HISTORIQUE.phrase(entree, entree.auteurNom);
  return (
    <li className="flex items-start gap-3 px-3 py-2 transition-colors duration-150 hover:bg-fond sm:items-center sm:px-4">
      <time dateTime={entree.creeLe.toISOString()} className="w-11 shrink-0 pt-1.5 text-sm font-medium tabular-nums text-texte-secondaire sm:pt-0">
        {formaterHeure(entree.creeLe)}
      </time>
      <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full ring-1 ring-inset", bulle)}>
        <Icone className="size-3.5" aria-hidden="true" />
        <span className="sr-only">{TEXTES_HISTORIQUE.actions[entree.action]}</span>
      </span>
      <p className="min-w-0 flex-1 pt-0.5 text-base leading-snug text-texte sm:truncate sm:pt-0" title={phraseComplete}>
        <Phrase entree={entree} />
        {entree.auteurIdentifiant && <span className="ms-1.5 font-mono text-sm text-texte-secondaire">{entree.auteurIdentifiant}</span>}
        {estSupprime && <span className="ms-1.5 text-sm text-texte-secondaire">({textes.compteSupprime})</span>}
      </p>
      <span className={cn(PASTILLE, pastille, "hidden md:inline-flex")} aria-hidden="true">
        {TEXTES_HISTORIQUE.actions[entree.action]}
      </span>
      <span className={cn(PASTILLE, "hidden w-32 justify-center bg-fond text-texte ring-bordure lg:inline-flex")}>{TEXTES_HISTORIQUE.modules[entree.module]}</span>
      {entree.lien ? (
        <Link
          href={entree.lien}
          aria-label={textes.ouvrirPage(TEXTES_HISTORIQUE.modules[entree.module])}
          title={textes.ouvrirPage(TEXTES_HISTORIQUE.modules[entree.module])}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-texte-secondaire transition-colors duration-150 hover:bg-ciel hover:text-primaire focus-visible:outline-2 focus-visible:outline-primaire sm:size-8"
        >
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span className="size-11 shrink-0 sm:size-8" aria-hidden="true" />
      )}
    </li>
  );
}

/** Actions regroupées par jour (heure de Casablanca), la plus récente d'abord : une carte par jour, une ligne par action. */
export function ListeHistorique({ entrees, aujourdhui }: { entrees: EntreeHistorique[]; aujourdhui: string }) {
  if (entrees.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-bordure-champ bg-surface px-6 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-canevas text-texte-secondaire">
          <History className="size-6" aria-hidden="true" />
        </span>
        <p className="text-base font-semibold text-texte">{textes.vide}</p>
        <Link href={CHEMIN_HISTORIQUE} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-base font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-10">
          <RotateCcw className="size-4" aria-hidden="true" />
          {TEXTES_HISTORIQUE.filtres.reinitialiser}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {grouperParJour(entrees, (date) => jourDansFuseau(date, FUSEAU_HORAIRE)).map((groupe) => (
        <section key={groupe.jour} aria-labelledby={`jour-${groupe.jour}`} className="overflow-hidden rounded-xl border border-bordure bg-surface shadow-carte">
          <h3
            id={`jour-${groupe.jour}`}
            className="flex items-center justify-between gap-3 border-b border-bordure bg-canevas px-4 py-2 text-sm font-semibold text-marine"
          >
            <span className="capitalize">{titreJour(groupe.jour, aujourdhui)}</span>
            <span className="font-medium tabular-nums text-texte-secondaire">{textes.total(groupe.entrees.length)}</span>
          </h3>
          <ol className="divide-y divide-bordure">
            {groupe.entrees.map((entree) => (
              <Ligne key={entree.id} entree={entree} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
