import { createElement, type ReactNode } from "react";
import { CalendarClock, Camera, CircleAlert, ClipboardList, MapPin, Sparkles, type LucideIcon } from "lucide-react";
import { PastilleEtat } from "@/components/exceptions/pastille-etat";
import { ResultatPointage } from "@/components/exceptions/resultat-pointage";
import { Pastille } from "@/components/ui/pastille";
import { CHEMIN_PHOTO_POINTAGE, type MoyenPointage } from "@/lib/constantes";
import { formaterHeure } from "@/lib/formats";
import { formaterMinutes } from "@/lib/metier/compteurs/format";
import { lienCarte } from "@/lib/metier/pointage-distance";
import { heureLisible, MINUTES_PAR_JOUR } from "@/lib/metier/programme";
import { couplesDuJour } from "@/lib/metier/sequence-pointages";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { cn } from "@/lib/utils";
import type { DetailJour } from "@/types";
import { Carte } from "./cartes-jour";
import { SaisieJournee } from "./saisie-journee";
import { SuppressionPointageJour } from "./correction-pointages";
import { CouplesPointages } from "./couples-pointages";
import { ICONES_MOYEN, iconeOrigine } from "./moyen-pointage";

const { pointages: textes, horaire: textesHoraire } = TEXTES_DETAIL_JOUR;

type PointageJour = DetailJour["pointages"][number];

// Téléphone : état et heures sur une ligne, appareil et moyen dessous, puis résultat. Ordinateur : une ligne.
const GRILLE = "grid grid-cols-[minmax(0,1fr)_3.5rem_5.5rem] gap-x-3 md:grid-cols-[8rem_minmax(0,1.2fr)_minmax(0,1fr)_4rem_5.5rem_minmax(0,1.6fr)]";
const LIEN = "inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 text-sm font-medium text-primaire underline-offset-2 hover:bg-ciel hover:underline focus-visible:outline-2 focus-visible:outline-primaire";

/** Icône dans une pastille carrée, libellé à côté. */
function Repere({ Icone, libelle, children }: { Icone: LucideIcon; libelle: string; children?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-start gap-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-ciel text-primaire">{createElement(Icone, { className: "size-[18px]", "aria-hidden": true })}</span>
      <span className="flex min-w-0 flex-col">
        <span className="flex min-h-8 items-center text-sm font-medium text-texte">{libelle}</span>
        {children}
      </span>
    </span>
  );
}

/** Ce qui a servi à pointer : badgeuse, appareil de l'employé (position, photo) ou saisie à la main (auteur). */
function Origine({ pointage }: { pointage: PointageJour }) {
  const Icone = iconeOrigine(pointage.source, pointage.appareil);
  if (pointage.source === "manuel") {
    return (
      <Repere Icone={Icone} libelle={textes.manuel}>
        <span className="text-sm text-texte-secondaire">{textes.saisiPar}</span>
      </Repere>
    );
  }
  if (pointage.source !== "distance") return <Repere Icone={Icone} libelle={textes.badgeuse} />;
  const appareil = pointage.appareil ? ` (${textes.appareils[pointage.appareil]})` : "";
  return (
    <Repere Icone={Icone} libelle={`${textes.distance}${appareil}`}>
      <span className="flex flex-wrap">
        {pointage.position && (
          <a href={lienCarte(pointage.position.latitude, pointage.position.longitude)} target="_blank" rel="noopener noreferrer" className={LIEN} title={textes.voirPositionAide} aria-label={textes.voirPositionAide}>
            <MapPin className="size-3.5" aria-hidden="true" />
            {textes.voirPosition}
          </a>
        )}
        {pointage.aPhoto && (
          <a href={CHEMIN_PHOTO_POINTAGE(pointage.id)} target="_blank" rel="noopener" className={LIEN} title={textes.voirPhotoAide} aria-label={textes.voirPhotoAide}>
            <Camera className="size-3.5" aria-hidden="true" />
            {textes.voirPhoto}
          </a>
        )}
      </span>
    </Repere>
  );
}

/** Un pointage : état, appareil, moyen, heure réelle, heure validée d'après le profil, résultat. */
function LignePointage({ pointage, estCorrigible }: { pointage: PointageJour; estCorrigible: boolean }) {
  const heure = formaterHeure(new Date(pointage.horodatage));
  const { pointValide } = pointage.statut;
  const IconeMoyen = ICONES_MOYEN[pointage.moyen as MoyenPointage];
  return (
    <div role="row" className={cn(GRILLE, "items-start gap-y-3 border-b border-bordure py-3 last:border-b-0 last:pb-0 md:items-center")}>
      <span role="cell" className="flex min-w-0 flex-col items-start gap-1">
        <PastilleEtat etat={pointage.etat} />
        {pointage.remarque && <span className="text-sm text-texte-secondaire">{pointage.remarque}</span>}
      </span>
      <span role="cell" className="order-4 md:order-none">
        <Origine pointage={pointage} />
      </span>
      <span role="cell" className="order-5 col-span-2 md:order-none md:col-span-1">
        {pointage.moyen && IconeMoyen ? <Repere Icone={IconeMoyen} libelle={textes.moyens[pointage.moyen]} /> : <span className="sr-only">{textes.sansMoyen}</span>}
      </span>
      <span role="cell" className="text-base font-semibold text-texte tabular-nums">{heure}</span>
      <span role="cell" className={pointValide === undefined ? "text-sm text-texte-secondaire" : "text-base font-semibold text-primaire tabular-nums"}>
        {pointValide === undefined ? textes.nonValide : heureLisible(pointValide)}
      </span>
      <span role="cell" className="order-6 col-span-3 flex items-start justify-between gap-1 md:order-none md:col-span-1">
        <ResultatPointage statut={pointage.statut} sansHeureValidee />
        {estCorrigible && pointage.source === "manuel" && <SuppressionPointageJour id={pointage.id} heure={heure} />}
      </span>
    </div>
  );
}

/** Service de nuit (profil qui finit le lendemain) : une heure saisie 12 h ou plus avant le début prévu est celle du lendemain. */
function seuilLendemain(horaire: DetailJour["horaire"]): number | null {
  if (!horaire || horaire.finPrevue <= MINUTES_PAR_JOUR) return null;
  return Math.max(0, horaire.debutPrevu - MINUTES_PAR_JOUR / 2);
}

/** Horaire prévu, sur une ligne au-dessus des pointages. */
function BandeHoraire({ horaire }: { horaire: DetailJour["horaire"] }) {
  if (!horaire) return <p className="mb-4 text-sm text-texte-secondaire">{textesHoraire.aucun}</p>;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-texte-secondaire">
      <span className="flex flex-wrap gap-2">
        <Pastille Icone={CalendarClock}>
          <span className="font-mono">{horaire.profilCode}</span> {horaire.profilNom}
        </Pastille>
        <Pastille ton="neutre" Icone={horaire.estDynamique ? Sparkles : CalendarClock}>{horaire.estDynamique ? textesHoraire.dynamique : textesHoraire.rotation}</Pastille>
      </span>
      <span className="tabular-nums">
        {textesHoraire.prevu} <span className="font-semibold text-texte">{textesHoraire.plage(heureLisible(horaire.debutPrevu), heureLisible(horaire.finPrevue))}</span>
      </span>
      <span className="tabular-nums">
        {textesHoraire.duree} <span className="font-semibold text-texte">{formaterMinutes(horaire.dureePrevue)}</span>
      </span>
      {horaire.entree !== null && horaire.sortie === null && (
        <Pastille ton="attention" Icone={CircleAlert}>{textesHoraire.sortieManquante}</Pastille>
      )}
    </div>
  );
}

/**
 * Pointages du jour avec l'horaire prévu : récapitulatif des couples entrée / sortie (coupés à minuit
 * pour un service de nuit), puis le détail de chaque pointage. Avec la page Pointage manuel : ajout
 * d'un pointage (Entrée ou Sortie décidée automatiquement) et suppression d'une saisie manuelle.
 */
export function CartePointages({
  pointages,
  horaire,
  nuitEntamee,
  correction,
}: Pick<DetailJour, "pointages" | "horaire" | "nuitEntamee"> & {
  /** Présent seulement si le compte peut saisir des pointages manuels. */
  correction?: { employeId: string; date: string };
}) {
  const action = <span className="rounded-md bg-fond px-2 py-0.5 text-sm tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">{textes.total(pointages.length)}</span>;
  const { colonnes } = textes;
  const sequence = pointages.map((pointage) => ({ instant: pointage.minutesService, etat: pointage.etat }));
  const couples = couplesDuJour(pointages.map((pointage) => ({ minutes: pointage.minutesService, etat: pointage.etat })), nuitEntamee);
  return (
    <Carte titre={textes.titre} Icone={ClipboardList} action={action}>
      <BandeHoraire horaire={horaire} />
      <section aria-labelledby="titre-couples" className="mb-5 flex flex-col gap-3">
        <h3 id="titre-couples" className="text-sm font-semibold text-marine">{textes.couples}</h3>
        <CouplesPointages couples={couples} />
        {correction && <SaisieJournee {...correction} sequence={sequence} seuilLendemain={seuilLendemain(horaire)} />}
      </section>
      {pointages.length === 0 ? (
        <p className="text-base text-texte-secondaire">{textes.aucun}</p>
      ) : (
        <div role="table" aria-label={textes.titre} className="flex flex-col">
          <div role="row" className={cn(GRILLE, "border-b border-bordure pb-2 text-sm font-semibold text-texte-secondaire")}>
            <span role="columnheader">{colonnes.pointage}</span>
            <span role="columnheader" className="sr-only md:not-sr-only">{colonnes.appareil}</span>
            <span role="columnheader" className="sr-only md:not-sr-only">{colonnes.moyen}</span>
            <span role="columnheader">{colonnes.reel}</span>
            <span role="columnheader">{colonnes.valide}</span>
            <span role="columnheader" className="sr-only md:not-sr-only">{colonnes.resultat}</span>
          </div>
          {pointages.map((pointage) => (
            <LignePointage key={pointage.id} pointage={pointage} estCorrigible={Boolean(correction)} />
          ))}
        </div>
      )}
    </Carte>
  );
}
