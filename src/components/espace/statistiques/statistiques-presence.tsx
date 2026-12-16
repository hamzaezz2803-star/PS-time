import type { ReactNode } from "react";
import { ChoixPeriode } from "@/components/ui/choix-periode";
import { CHEMIN_ESPACE, STATISTIQUES_EMPLOYES_MAX, STATISTIQUES_PERIODES } from "@/lib/constantes";
import type { DonneesStatistiques } from "@/lib/donnees/statistiques-presence";
import { formaterJour, formaterJourCourt } from "@/lib/formats";
import { arriveesParHeure, bilanDuJour, cumulerBilans, joursParEvenement, parJourDeSemaine, presenceParDepartement } from "@/lib/metier/statistiques-presence";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { cn } from "@/lib/utils";
import { BarresDepartements } from "./barres-departements";
import { BarresEvenements } from "./barres-evenements";
import { ChiffresCles } from "./chiffres-cles";
import { GraphiqueColonnes } from "./graphique-colonnes";


const textes = TEXTES_PRESENCE.statistiques;
const CARTE = "rounded-xl border border-bordure bg-surface p-4 shadow-carte";

/** Statistiques de présence calculées sur les vrais pointages : chiffres clés puis graphiques. */
export function StatistiquesPresence({
  donnees,
  periode,
  derniers,
  anomalies,
  demandes,
}: {
  donnees: DonneesStatistiques;
  periode: number;
  /** Derniers pointages du jour, déjà mis en forme (null : non affichés). */
  derniers?: ReactNode;
  /** Anomalies à corriger de la période, déjà mises en forme. */
  anomalies?: ReactNode;
  /** Demandes de congé à valider par ce compte (null : il ne signe pas de demandes). */
  demandes?: ReactNode;
}) {
  const { employes, jours, maintenant } = donnees;
  const bilans = jours.map((jour) => bilanDuJour(employes, jour, maintenant));
  const aujourdhui = bilans[bilans.length - 1] ?? bilanDuJour(employes, maintenant.jour, maintenant);
  const cumul = cumulerBilans(bilans);
  const arrivees = arriveesParHeure(employes, maintenant.jour);
  const semaine = parJourDeSemaine(bilans);
  const g = textes.graphiques;

  return (
    <section aria-labelledby="titre-statistiques" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titre-statistiques" className="text-lg font-semibold text-marine">{textes.titre}</h2>
          {donnees.estTronque && <p className="text-sm text-attention">{textes.tronque(STATISTIQUES_EMPLOYES_MAX)}</p>}
        </div>
        <ChoixPeriode periodes={STATISTIQUES_PERIODES} periode={periode} lien={(jours) => `${CHEMIN_ESPACE}?periode=${jours}`} libelle={textes.periode} texte={textes.joursPeriode} />
      </div>

      <ChiffresCles bilans={bilans} aujourdhui={aujourdhui} cumul={cumul} periode={periode} etiquettes={jours.map(formaterJourCourt)} etiquettesLongues={jours.map(formaterJour)} aCote={derniers} />

      {/* Anomalies et demandes à valider côte à côte sur grand écran : ce qui attend une action. */}
      {(anomalies || demandes) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {anomalies && <div className={cn(CARTE, demandes ? "lg:col-span-2" : "lg:col-span-3")}>{anomalies}</div>}
          {demandes && <div className={cn(CARTE, !anomalies && "lg:col-span-3")}>{demandes}</div>}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={cn(CARTE, "lg:col-span-2")}>
          <GraphiqueColonnes
            id="presence-jours"
            titre={textes.graphiques.presenceJours}
            etiquettes={jours.map(formaterJourCourt)}
            etiquettesLongues={jours.map(formaterJour)}
            mode="empile"
            unite="nombre"
            series={[
              { cle: "a_l_heure", nom: textes.statuts.a_l_heure, couleur: "bg-graphe-a-l-heure", valeurs: bilans.map((b) => b.aLHeure) },
              { cle: "en_retard", nom: textes.statuts.en_retard, couleur: "bg-graphe-retard", valeurs: bilans.map((b) => b.enRetard) },
              { cle: "absent", nom: textes.statuts.absent, couleur: "bg-graphe-absent", valeurs: bilans.map((b) => b.absents) },
              { cle: "justifie", nom: textes.statuts.justifie, couleur: "bg-graphe-justifie", valeurs: bilans.map((b) => b.justifies) },
              { cle: "attendu", nom: textes.statuts.attendu, couleur: "bg-graphe-attente", valeurs: bilans.map((b) => b.attendus) },
            ]}
          />
        </div>

        <div className={CARTE}>
          <BarresDepartements lignes={presenceParDepartement(employes, maintenant)} />
        </div>

        <div className={CARTE}>
          <BarresEvenements lignes={joursParEvenement(employes)} />
        </div>

        {/* Trois graphiques côte à côte sur ordinateur, empilés sur téléphone. */}
        <div className="contents">
          <div className={CARTE}>
            <GraphiqueColonnes
              id="jours-semaine"
              hauteur="compacte"
              titre={g.semaine}
              etiquettes={[...g.joursSemaine]}
              etiquettesLongues={[...g.joursSemaineLongs]}
              mode="groupe"
              unite="nombre"
              libelleCategorie={g.jourSemaine}
              series={[
                { cle: "retards", nom: g.retards, couleur: "bg-graphe-retard", valeurs: semaine.map((s) => s.retards) },
                { cle: "absents", nom: g.absents, couleur: "bg-graphe-absent", valeurs: semaine.map((s) => s.absents) },
              ]}
            />
          </div>

          <div className={CARTE}>
            {arrivees.length === 0 ? (
              <div className="flex flex-col gap-1">
                <p className="text-base font-semibold text-marine">{textes.graphiques.arrivees}</p>
                <p className="rounded-lg bg-fond px-3 py-4 text-sm text-texte-secondaire">{textes.graphiques.videAujourdhui}</p>
              </div>
            ) : (
              <GraphiqueColonnes
                id="arrivees"
                hauteur="compacte"
                titre={textes.graphiques.arrivees}
                etiquettes={arrivees.map((a) => textes.graphiques.heure(a.heure))}
                etiquettesLongues={arrivees.map((a) => textes.graphiques.tranche(a.heure))}
                mode="groupe"
                unite="nombre"
                libelleCategorie={textes.graphiques.heureColonne}
                series={[{ cle: "arrivees", nom: textes.graphiques.arriveesValeur, couleur: "bg-primaire", valeurs: arrivees.map((a) => a.arrivees) }]}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
