import { CalendarRange, CircleAlert, Clock4, Timer, UserCheck, UserX } from "lucide-react";
import { formaterDuree } from "@/lib/metier/programme";
import { tauxPresence, type BilanJour } from "@/lib/metier/statistiques-presence";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { cn } from "@/lib/utils";
import { TuileStatistique } from "./tuile-statistique";

const textes = TEXTES_PRESENCE.statistiques;
const t = textes.tuiles;
type Bilan = Omit<BilanJour, "jour" | "effectif">;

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

/** Jauge horizontale : heures travaillées sur heures prévues. */
function JaugeHeures({ travaillees, prevues }: { travaillees: number; prevues: number }) {
  const taux = prevues === 0 ? 0 : Math.round((travaillees / prevues) * 100);
  return (
    <span role="img" aria-label={t.jaugeHeures(taux)} className="flex items-center gap-2">
      <span className="h-2 flex-1 overflow-hidden rounded-sm bg-canevas" aria-hidden="true">
        <span className="block h-full rounded-sm bg-primaire" style={{ width: `${Math.min(taux, 100)}%` }} />
      </span>
      <span className="text-sm font-semibold text-marine tabular-nums">{taux} %</span>
    </span>
  );
}

/** Chiffres clés sur une seule rangée : la période, aujourd'hui, puis les heures. */
export function ChiffresCles({ aujourdhui, cumul, periode }: { aujourdhui: BilanJour; cumul: Bilan; periode: number }) {
  const presents = aujourdhui.aLHeure + aujourdhui.enRetard;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
      <TuileStatistique
        libelle={t.tauxPeriode(periode)}
        valeur={pourcent(tauxPresence(cumul))}
        detail={t.tauxPeriodeDetail(cumul.absents)}
        Icone={CalendarRange}
        ton="succes"
        visuel={<BarreRepartition cumul={cumul} />}
      />
      <TuileStatistique libelle={t.presents} valeur={pourcent(tauxPresence(aujourdhui))} detail={t.presentsDetail(presents, presents + aujourdhui.absents)} Icone={UserCheck} ton="succes" />
      <TuileStatistique libelle={t.retards} valeur={String(aujourdhui.enRetard)} detail={t.retardsDetail(formaterDuree(aujourdhui.minutesRetard))} Icone={CircleAlert} ton="attention" />
      <TuileStatistique libelle={t.absents} valeur={String(aujourdhui.absents)} detail={t.absentsDetail(aujourdhui.attendus, aujourdhui.justifies)} Icone={UserX} ton="erreur" />
      <TuileStatistique
        libelle={t.heuresTravaillees(periode)}
        valeur={formaterDuree(cumul.minutesTravaillees)}
        detail={t.heuresTravailleesDetail(formaterDuree(cumul.minutesPrevues))}
        Icone={Timer}
        ton="primaire"
        visuel={<JaugeHeures travaillees={cumul.minutesTravaillees} prevues={cumul.minutesPrevues} />}
      />
      <TuileStatistique libelle={t.heuresSup(periode)} valeur={formaterDuree(cumul.minutesSupplementaires)} detail={t.heuresSupDetail(formaterDuree(cumul.minutesRetard))} Icone={Clock4} ton="primaire" />
    </div>
  );
}
