import Link from "next/link";
import { CircleAlert, Gauge } from "lucide-react";
import { CHEMIN_COMPTEURS } from "@/lib/constantes";
import { formaterJour } from "@/lib/formats";
import { formaterValeur } from "@/lib/metier/compteurs/format";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import type { Compteur, DetailJour, NombreAffiche, ValeurAffichee } from "@/types";
import { Carte } from "./cartes-jour";

const textes = TEXTES_DETAIL_JOUR.compteurs;
const JOURS_TENDANCE = 7;

/** Mini-barres des variations des 7 derniers jours ; aussi lisibles en clair par les lecteurs d'écran. */
function Tendance({ compteur, points }: { compteur: Compteur; points: { jour: string; valeur: number | null }[] }) {
  const maximum = Math.max(1, ...points.map((point) => Math.abs(point.valeur ?? 0)));
  return (
    <figure className="flex flex-col gap-1">
      <div className="flex h-8 items-end gap-1" aria-hidden="true">
        {points.map((point, index) => (
          <span
            key={point.jour}
            className={point.valeur === null ? "h-1 flex-1 rounded-sm border border-dashed border-bordure-champ" : index === points.length - 1 ? "flex-1 rounded-sm bg-primaire" : "flex-1 rounded-sm bg-primaire/30"}
            style={point.valeur === null ? undefined : { height: `${Math.max(8, (Math.abs(point.valeur) / maximum) * 100)}%` }}
          />
        ))}
      </div>
      <figcaption className="sr-only">
        {textes.tendance(compteur.nom)} :{" "}
        {points.map((point) => textes.valeurJour(formaterJour(point.jour), point.valeur === null ? textes.sansValeur : formaterValeur(point.valeur, compteur.unite))).join(", ")}
      </figcaption>
    </figure>
  );
}

/** Un nombre (V ou C), ou « Non calculable » avec sa raison. */
function Nombre({ compteur, nombre, grand }: { compteur: Compteur; nombre: NombreAffiche; grand?: boolean }) {
  if (nombre.valeur !== null) {
    return <p className={grand ? "text-2xl font-semibold text-marine tabular-nums" : "text-lg font-semibold text-texte tabular-nums"}>{formaterValeur(nombre.valeur, compteur.unite)}</p>;
  }
  return (
    <div className="flex flex-col gap-0.5">
      <p className="flex items-center gap-1.5 text-base font-semibold text-attention">
        <CircleAlert className="size-4" aria-hidden="true" />
        {textes.nonCalculable}
      </p>
      <p className="text-sm text-texte-secondaire">{nombre.message}</p>
    </div>
  );
}

/** Carte d'un compteur : cumul (C) en grand, variation du jour (V), tendance des variations et formule. */
function CarteValeur({ compteur, valeur, points }: { compteur: Compteur; valeur: ValeurAffichee; points: { jour: string; valeur: number | null }[] }) {
  return (
    <article className="flex w-64 shrink-0 snap-start flex-col gap-3 rounded-lg border border-bordure bg-surface p-4">
      <h4 className="text-sm font-medium text-texte-secondaire">{compteur.nom}</h4>
      <div className="flex flex-col gap-0.5">
        <span className="text-sm text-texte-secondaire">
          {textes.cumul}
          {valeur.debutCumul && `, ${textes.depuis(formaterJour(valeur.debutCumul))}`}
        </span>
        <Nombre compteur={compteur} nombre={valeur.cumul} grand />
      </div>
      <div className="flex flex-col gap-0.5 border-t border-bordure pt-2">
        <span className="text-sm text-texte-secondaire">{textes.variation}</span>
        <Nombre compteur={compteur} nombre={valeur.variation} />
      </div>
      <Tendance compteur={compteur} points={points} />
      <p className="mt-auto truncate border-t border-bordure pt-2 font-mono text-sm text-texte-secondaire" title={compteur.formule}>
        <span className="sr-only">{textes.formule} : </span>
        {compteur.formule}
      </p>
    </article>
  );
}

/** Variations des 7 derniers jours jusqu'à la date affichée. */
function pointsTendance(detail: DetailJour, idCompteur: string) {
  return detail.jours.filter((jour) => jour.jour <= detail.date).slice(-JOURS_TENDANCE).map((jour) => ({
    jour: jour.jour,
    valeur: jour.valeurs.find((valeur) => valeur.idCompteur === idCompteur)?.variation.valeur ?? null,
  }));
}

/** Compteurs actifs du jour affiché : variation (V) et cumul (C), en une bande défilable. */
export function CompteursJour({ detail }: { detail: DetailJour }) {
  const valeurs = detail.jours.find((jour) => jour.jour === detail.date)?.valeurs ?? [];
  return (
    <Carte titre={textes.titre} Icone={Gauge} action={<Link href={CHEMIN_COMPTEURS} className="rounded-md px-2 py-1 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire">{textes.lienGestion}</Link>}>
      {detail.compteurs.length === 0 ? (
        <div className="flex flex-col gap-1">
          <p className="text-base text-texte">{textes.aucun}</p>
          <p className="text-sm text-texte-secondaire">{textes.aucunAction}</p>
        </div>
      ) : (
        <div className="relative -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2" tabIndex={0} role="group" aria-label={textes.titre}>
          {valeurs.map((valeur) => {
            const compteur = detail.compteurs.find((element) => element.id === valeur.idCompteur);
            return compteur ? <CarteValeur key={valeur.idCompteur} compteur={compteur} valeur={valeur} points={pointsTendance(detail, compteur.id)} /> : null;
          })}
        </div>
      )}
    </Carte>
  );
}
