import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { z } from "zod";
import { ListeHistorique } from "@/components/historique/liste-historique";
import { STYLES_ACTIONS } from "@/components/historique/styles-actions";
import { Chargement } from "@/components/ui/chargement";
import { MessageErreur } from "@/components/ui/message-erreur";
import { ChiffresSuivi } from "@/components/utilisateurs/suivi/chiffres-suivi";
import { EnteteSuivi } from "@/components/utilisateurs/suivi/entete-suivi";
import { RepartitionSuivi } from "@/components/utilisateurs/suivi/repartition-suivi";
import { ACTIONS_HISTORIQUE, CHEMIN_HISTORIQUE, FUSEAU_HORAIRE, MODULES_HISTORIQUE } from "@/lib/constantes";
import { aujourdhuiLocal } from "@/lib/donnees/compteurs-calcul";
import { chargerHistorique, type PageHistorique } from "@/lib/donnees/historique";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { chargerSuiviCompte, type SuiviCompte } from "@/lib/donnees/suivi-utilisateurs";
import { ajouterJours } from "@/lib/metier/compteurs/periodes";
import { heureLocaleVersUtc } from "@/lib/metier/pointages";
import { lirePeriodeSuivi, repartir } from "@/lib/metier/suivi-utilisateurs";
import { TEXTES_HISTORIQUE } from "@/lib/textes/historique";
import { TEXTES_UTILISATEURS } from "@/lib/textes/utilisateurs";
import { chaineHistorique, type RechercheHistorique } from "@/lib/validation/historique";

const textes = TEXTES_UTILISATEURS.suivi;

export const metadata: Metadata = { title: textes.titrePage };

type Parametres = Promise<{ id: string }>;
type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

export default function PageSuiviUtilisateur({ params, searchParams }: { params: Parametres; searchParams: ParametresRecherche }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <Suspense fallback={<Chargement message={textes.chargement} />}>
        <ContenuSuivi params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ContenuSuivi({ params, searchParams }: { params: Parametres; searchParams: ParametresRecherche }) {
  // Réservé au super administrateur : vérifié ici, jamais seulement dans le menu.
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.estSuperAdmin) return <MessageErreur message={TEXTES_UTILISATEURS.droits} className="text-base" />;

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return <MessageErreur message={textes.introuvable} className="text-base" />;
  const valeurJours = (await searchParams).jours;
  const jours = lirePeriodeSuivi(Array.isArray(valeurJours) ? valeurJours[0] : valeurJours);

  // Jours entiers de Casablanca, aujourd'hui compris : même période que la frise de l'historique.
  const aujourdhui = aujourdhuiLocal();
  const recherche: RechercheHistorique = { du: ajouterJours(aujourdhui, -(jours - 1)), au: aujourdhui, auteurId: id, module: null, action: null, texte: "", page: 1 };
  const depuis = heureLocaleVersUtc(recherche.du, "00:00", FUSEAU_HORAIRE) ?? new Date();
  let suivi: SuiviCompte | null;
  let historique: PageHistorique;
  try {
    [suivi, historique] = await Promise.all([chargerSuiviCompte(id, depuis), chargerHistorique(recherche)]);
  } catch (erreur) {
    console.error("Échec du chargement du suivi d'un compte", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <MessageErreur message={textes.echec} className="text-base" />;
  }
  if (!suivi) return <MessageErreur message={textes.introuvable} className="text-base" />;

  return (
    <>
      <EnteteSuivi compte={suivi.compte} jours={jours} />
      <ChiffresSuivi suivi={suivi} jours={jours} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RepartitionSuivi
          titre={textes.parAction}
          parts={repartir(historique.resume, ACTIONS_HISTORIQUE)}
          libelle={(action) => TEXTES_HISTORIQUE.actionsPluriel[action]}
          Icone={(action) => STYLES_ACTIONS[action].Icone}
        />
        <RepartitionSuivi titre={textes.parModule} parts={repartir(suivi.parModule, MODULES_HISTORIQUE)} libelle={(module) => TEXTES_HISTORIQUE.modules[module]} />
      </div>
      <section aria-labelledby="titre-dernieres-actions" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titre-dernieres-actions" className="flex items-baseline gap-2 text-lg font-semibold text-marine">
            {textes.dernieresActions}
            <span className="text-sm font-medium tabular-nums text-texte-secondaire">{TEXTES_HISTORIQUE.liste.total(historique.total)}</span>
          </h2>
          {historique.total > 0 && (
            <Link
              href={`${CHEMIN_HISTORIQUE}${chaineHistorique(recherche)}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-primaire transition-colors duration-150 hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9"
            >
              {textes.toutVoir}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
        <ListeHistorique entrees={historique.entrees} aujourdhui={aujourdhui} />
      </section>
    </>
  );
}
