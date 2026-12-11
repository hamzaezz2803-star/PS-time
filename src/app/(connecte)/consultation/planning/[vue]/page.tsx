import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UserRoundSearch } from "lucide-react";
import { ZoneAffectation } from "@/components/planning/affectation-evenement";
import { BarrePlanning } from "@/components/planning/barre-planning";
import { CalendrierSemaines } from "@/components/planning/calendrier-mensuel";
import { LegendePlanning } from "@/components/planning/legende-planning";
import { NavigationPlanning, ZonePlanning } from "@/components/planning/navigation-planning";
import { PlanningAnnuel } from "@/components/planning/planning-annuel";
import { PlanningEquipe } from "@/components/planning/planning-equipe";
import { ResumePlanning } from "@/components/planning/resume-planning";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PLANNING_EQUIPE_MAX, VUES_PLANNING } from "@/lib/constantes";
import { aujourdhuiLocal } from "@/lib/donnees/compteurs-calcul";
import { listerDepartements } from "@/lib/donnees/departements";
import { listerEmployesSelection, listerGroupes } from "@/lib/donnees/groupes";
import { listerEvenementsAffectables } from "@/lib/donnees/justifications";
import { listerProfilsAffectables } from "@/lib/donnees/profils-jours";
import { chargerPlanningEmploye, chargerPlanningEquipe, type CibleEquipe } from "@/lib/donnees/planning-consultation";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { idsDescendants } from "@/lib/metier/arbre";
import { joursEntre } from "@/lib/metier/compteurs/periodes";
import { peutAcceder } from "@/lib/metier/droits";
import { bornesDeLaVue, semaineDu, semainesDuMois, totaliser } from "@/lib/metier/planning-consultation";
import { TEXTES_PLANNING as textes } from "@/lib/textes/planning";
import { lireSelectionPlanning, lireVuePlanning, type SelectionPlanning } from "@/lib/validation/planning-consultation";

export const metadata: Metadata = { title: textes.titrePage };

// Les affichages sont connus : leurs adresses sont préparées à la construction.
export const generateStaticParams = () => VUES_PLANNING.map((vue) => ({ vue }));

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;
/** `peutOuvrir` : le compte a la page Détail jour, ouverte d'un clic sur un jour. */
type ContexteAffichage = { selection: SelectionPlanning; aujourdhui: string; peutOuvrir: boolean };

/** Consultation > Planning > Hebdomadaire, Mensuel ou Annuel (même écran, affichage choisi par l'adresse). */
export default function PagePlanning({ params, searchParams }: PageProps<"/consultation/planning/[vue]">) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <EnTetePage titre={textes.titrePage} />
      <Suspense fallback={<Chargement message={textes.chargement} />}>
        <ContenuPlanning params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ContenuPlanning({ params, searchParams }: { params: Promise<{ vue: string }>; searchParams: ParametresRecherche }) {
  const vue = lireVuePlanning((await params).vue);
  if (!vue) notFound();
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutAcceder(utilisateur, "planning")) return <MessageErreur message={textes.droits} className="text-base" />;

  const aujourdhui = aujourdhuiLocal();
  const selection = lireSelectionPlanning(vue, await searchParams, aujourdhui);
  // Les cartes des événements et des profils ne sont chargées (et montrées) que pour le super administrateur.
  const [employes, departements, groupes, evenements, profils] = await Promise.all([
    listerEmployesSelection(),
    listerDepartements(),
    listerGroupes(),
    utilisateur.estSuperAdmin ? listerEvenementsAffectables() : Promise.resolve([]),
    utilisateur.estSuperAdmin ? listerProfilsAffectables() : Promise.resolve([]),
  ]);
  const contexte = { selection, aujourdhui, peutOuvrir: peutAcceder(utilisateur, "detail_jour") };

  return (
    <NavigationPlanning selection={selection}>
      <BarrePlanning employes={employes} departements={departements} groupes={groupes.map(({ id, nom }) => ({ id, nom }))} aujourdhui={aujourdhui} />
      <ZonePlanning>
        {/* Événements et profils posés sur les journées : super administrateur seulement (revérifié par l'action). */}
        <ZoneAffectation actif={utilisateur.estSuperAdmin} evenements={evenements} profils={profils}>
          {selection.par === "employe" && selection.employe && <PlanningEmploye employeId={selection.employe} {...contexte} />}
          {selection.par === "departement" && selection.departement && (
            <Equipe
              nom={departements.find(({ id }) => id === selection.departement)?.nom}
              cible={{ type: "departements", ids: [selection.departement, ...idsDescendants(departements, selection.departement)] }}
              {...contexte}
            />
          )}
          {selection.par === "groupe" && selection.groupe && <Equipe nom={groupes.find(({ id }) => id === selection.groupe)?.nom} cible={{ type: "groupe", id: selection.groupe }} {...contexte} />}
          {!selection[selection.par] && <RienDeChoisi titre={textes.vide[selection.par]} />}
        </ZoneAffectation>
      </ZonePlanning>
    </NavigationPlanning>
  );
}

function RienDeChoisi({ titre }: { titre: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-bordure-champ bg-surface px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-ciel text-primaire ring-8 ring-ciel/40">
        <UserRoundSearch className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-1 text-base font-semibold text-texte">{titre}</p>
    </div>
  );
}

function signalerEchec(erreur: unknown) {
  console.error("Échec du chargement du planning", { type: erreur instanceof Error ? erreur.name : "inconnu" });
  return <MessageErreur message={textes.echec} className="text-base" />;
}

async function PlanningEmploye({ employeId, selection, aujourdhui, peutOuvrir }: ContexteAffichage & { employeId: string }) {
  const { debut, fin } = bornesDeLaVue(selection);
  let resultat;
  try {
    resultat = await chargerPlanningEmploye(employeId, debut, fin);
  } catch (erreur) {
    return signalerEchec(erreur);
  }
  if (!resultat.ok) return <MessageErreur message={textes.erreurs[resultat.erreur]} className="text-base" />;

  const { employe } = resultat;
  const commun = { jours: new Map(resultat.jours.map((jour) => [jour.jour, jour])), employeId: employe.id, aujourdhui, peutOuvrir };
  return (
    <>
      <ResumePlanning titre={employe.nomComplet} sousTitre={`${employe.matricule} · ${employe.departement}`} totaux={totaliser(resultat.jours)} />
      {selection.vue === "annuel" ? (
        <PlanningAnnuel annee={selection.annee} {...commun} />
      ) : (
        <CalendrierSemaines semaines={selection.vue === "mensuel" ? semainesDuMois(selection.mois) : [semaineDu(selection.semaine)]} {...commun} />
      )}
      <LegendePlanning codesColores={resultat.codesColores} couleursDefaut={resultat.couleursDefaut} />
    </>
  );
}

async function Equipe({ nom, cible, selection, aujourdhui, peutOuvrir }: ContexteAffichage & { nom: string | undefined; cible: CibleEquipe }) {
  if (!nom) return <MessageErreur message={textes.erreurs.equipe} className="text-base" />;
  if (selection.vue === "annuel") return <RienDeChoisi titre={textes.equipe.annuel} />;
  const { debut, fin } = bornesDeLaVue(selection);
  let resultat;
  try {
    resultat = await chargerPlanningEquipe(cible, debut, fin);
  } catch (erreur) {
    return signalerEchec(erreur);
  }
  const { lignes, estTronque, codesColores, couleursDefaut } = resultat;
  if (lignes.length === 0) return <RienDeChoisi titre={textes.equipe.vide} />;
  return (
    <>
      <ResumePlanning titre={nom} sousTitre={textes.equipe.effectif(lignes.length)} totaux={totaliser(lignes.flatMap((ligne) => ligne.jours))} />
      {estTronque && <MessageErreur message={textes.equipe.tronque(PLANNING_EQUIPE_MAX)} className="text-base" />}
      <PlanningEquipe lignes={lignes} jours={joursEntre(debut, fin)} vue={selection.vue} aujourdhui={aujourdhui} peutOuvrir={peutOuvrir} />
      <LegendePlanning codesColores={codesColores} couleursDefaut={couleursDefaut} />
    </>
  );
}
