"use client";

import { useState, type ReactNode } from "react";
import { CalendarRange, CircleAlert, Clock4, Timer, UserCheck, UserX, type LucideIcon } from "lucide-react";
import { graduations, moyenneConnue, segmentsCourbe } from "@/lib/metier/graphiques";
import { formaterDuree } from "@/lib/metier/programme";
import { tauxPresence, type BilanJour } from "@/lib/metier/statistiques-presence";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { cn } from "@/lib/utils";
import { CourbeIndicateur } from "./courbe-indicateur";
import { TuileStatistique, type TonTuile } from "./tuile-statistique";

const textes = TEXTES_PRESENCE.statistiques;
const t = textes.tuiles;
const g = textes.graphiques;
type Bilan = Omit<BilanJour, "jour" | "effectif">;
type Unite = "pourcent" | "nombre" | "minutes";

const pourcent = (taux: number | null) => (taux === null ? t.sansDonnee : textes.pourcentage(taux));

/** Barre segmentée de la période (à l'heure, en retard, absents, justifiés) : part du tout, sans anneau. */
function BarreRepartition({ cumul }: { cumul: Bilan }) {
  const parts = [
    { cle: "a_l_heure", valeur: cumul.aLHeure, fond: "bg-graphe-a-l-heure" },
    { cle: "en_retard", valeur: cumul.enRetard, fond: "bg-graphe-retard" },
    { cle: "absent", valeur: cumul.absents, fond: "bg-graphe-absent" },
    { cle: "justifie", valeur: cumul.justifies, fond: "bg-graphe-justifie" },
  ] as const;
  const total = parts.reduce((somme, part) => somme + part.valeur, 0);
  if (total === 0) return null;
  const libelle = parts.map((part) => t.partStatut(textes.statuts[part.cle], part.valeur, Math.round((part.valeur / total) * 100))).join(", ");
  return (
    <span role="img" aria-label={libelle} title={libelle} className="flex h-2 gap-[2px] overflow-hidden rounded-sm">
      {parts.map((part) => part.valeur > 0 && <span key={part.cle} className={cn("h-full", part.fond)} style={{ flexGrow: part.valeur }} />)}
    </span>
  );
}

/** Mini courbe de la période dans une tuile (décor : la grande courbe et son tableau portent les valeurs). */
function MiniCourbe({ valeurs }: { valeurs: (number | null)[] }) {
  const haut = Math.max(1, ...valeurs.map((valeur) => valeur ?? 0));
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-8 w-full overflow-visible" aria-hidden="true">
      {segmentsCourbe(valeurs, haut).map((segment) => (
        <polyline key={segment[0]?.rang} points={segment.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" className="stroke-primaire/60" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

type Indicateur = {
  cle: string;
  libelle: string;
  valeur: string;
  detail: string;
  Icone: LucideIcon;
  ton: TonTuile;
  titreCourbe: string;
  nom: string;
  unite: Unite;
  serie: (number | null)[];
  visuel?: ReactNode;
};

/** Les six indicateurs : chiffre de la tuile et série par jour (null = personne attendu ce jour-là). */
function indicateurs(bilans: BilanJour[], aujourdhui: BilanJour, cumul: Bilan, periode: number): Indicateur[] {
  const attendu = (b: BilanJour, valeur: number) => (b.prevus === 0 && valeur === 0 ? null : valeur);
  const presents = aujourdhui.aLHeure + aujourdhui.enRetard;
  return [
    { cle: "taux", libelle: t.tauxPeriode(periode), valeur: pourcent(tauxPresence(cumul)), detail: t.tauxPeriodeDetail(cumul.absents), Icone: CalendarRange, ton: "succes", titreCourbe: g.taux, nom: g.tauxValeur, unite: "pourcent", serie: bilans.map(tauxPresence), visuel: <BarreRepartition cumul={cumul} /> },
    { cle: "presents", libelle: t.presents, valeur: pourcent(tauxPresence(aujourdhui)), detail: t.presentsDetail(presents, presents + aujourdhui.absents), Icone: UserCheck, ton: "succes", titreCourbe: g.indicateurs.presents, nom: g.indicateurs.presentsNom, unite: "nombre", serie: bilans.map((b) => attendu(b, b.aLHeure + b.enRetard)) },
    { cle: "retards", libelle: t.retards, valeur: String(aujourdhui.enRetard), detail: t.retardsDetail(formaterDuree(aujourdhui.minutesRetard)), Icone: CircleAlert, ton: "attention", titreCourbe: g.indicateurs.retards, nom: g.retards, unite: "nombre", serie: bilans.map((b) => attendu(b, b.enRetard)) },
    { cle: "absents", libelle: t.absents, valeur: String(aujourdhui.absents), detail: t.absentsDetail(aujourdhui.attendus, aujourdhui.justifies), Icone: UserX, ton: "erreur", titreCourbe: g.indicateurs.absents, nom: g.absents, unite: "nombre", serie: bilans.map((b) => attendu(b, b.absents)) },
    { cle: "heures", libelle: t.heuresTravaillees(periode), valeur: formaterDuree(cumul.minutesTravaillees), detail: t.heuresTravailleesDetail(formaterDuree(cumul.minutesPrevues)), Icone: Timer, ton: "primaire", titreCourbe: g.indicateurs.heures, nom: g.travaillees, unite: "minutes", serie: bilans.map((b) => attendu(b, b.minutesTravaillees)) },
    { cle: "sup", libelle: t.heuresSup(periode), valeur: formaterDuree(cumul.minutesSupplementaires), detail: t.heuresSupDetail(formaterDuree(cumul.minutesRetard)), Icone: Clock4, ton: "primaire", titreCourbe: g.indicateurs.sup, nom: g.heuresSup, unite: "minutes", serie: bilans.map((b) => attendu(b, b.minutesSupplementaires)) },
  ];
}

/** Axe et formats selon l'unité : 0 à 100 % fixe, nombres entiers, ou heures rondes. */
function axe(unite: Unite, serie: (number | null)[]) {
  if (unite === "pourcent") return { graduations: [0, 25, 50, 75, 100], formaterAxe: (v: number) => `${v} %`, formater: (v: number | null) => (v === null ? g.personneAttendu : textes.pourcentage(v)) };
  const maximum = Math.max(0, ...serie.map((v) => v ?? 0));
  if (unite === "nombre") return { graduations: graduations(maximum), formaterAxe: String, formater: (v: number | null) => (v === null ? g.personneAttendu : String(v)) };
  return { graduations: graduations(maximum / 60).map((h) => h * 60), formaterAxe: (v: number) => `${v / 60} h`, formater: (v: number | null) => (v === null ? g.personneAttendu : formaterDuree(Math.round(v))) };
}

/**
 * Chiffres clés sur une rangée, chacun avec sa mini courbe ; un clic choisit l'indicateur tracé
 * en grand dessous (avec la moyenne de la période).
 */
export function ChiffresCles({ bilans, aujourdhui, cumul, periode, etiquettes, etiquettesLongues, aCote }: { bilans: BilanJour[]; aujourdhui: BilanJour; cumul: Bilan; periode: number; etiquettes: string[]; etiquettesLongues: string[]; /** Panneau à droite de la grande courbe sur grand écran (derniers pointages). */ aCote?: ReactNode }) {
  const liste = indicateurs(bilans, aujourdhui, cumul, periode);
  const [choisi, setChoisi] = useState(liste[0]?.cle);
  const actif = liste.find((indicateur) => indicateur.cle === choisi) ?? liste[0];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {liste.map((indicateur) => (
          <TuileStatistique
            key={indicateur.cle}
            libelle={indicateur.libelle}
            valeur={indicateur.valeur}
            detail={indicateur.detail}
            Icone={indicateur.Icone}
            ton={indicateur.ton}
            visuel={indicateur.visuel ?? <MiniCourbe valeurs={indicateur.serie} />}
            estActif={indicateur.cle === actif?.cle}
            onChoisir={() => setChoisi(indicateur.cle)}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        {actif && (
          <div className="min-w-0 rounded-xl border border-bordure bg-surface p-4 shadow-carte">
            <CourbeIndicateur
              id={`courbe-${actif.cle}`}
              titre={actif.titreCourbe}
              nom={actif.nom}
              etiquettes={etiquettes}
              etiquettesLongues={etiquettesLongues}
              valeurs={actif.serie}
              moyenne={actif.unite === "pourcent" ? tauxPresence(cumul) : moyenneConnue(actif.serie)}
              {...axe(actif.unite, actif.serie)}
            />
          </div>
        )}
        {aCote && <div className="rounded-xl border border-bordure bg-surface p-4 shadow-carte">{aCote}</div>}
      </div>
    </>
  );
}
