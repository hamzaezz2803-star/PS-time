import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { STYLES_ACTIONS } from "@/components/historique/styles-actions";
import { Chargement } from "@/components/ui/chargement";
import { MessageErreur } from "@/components/ui/message-erreur";
import { ChiffresSuivi } from "@/components/utilisateurs/suivi/chiffres-suivi";
import { EnteteSuivi } from "@/components/utilisateurs/suivi/entete-suivi";
import { FriseSuivi } from "@/components/utilisateurs/suivi/frise-suivi";
import { RepartitionSuivi } from "@/components/utilisateurs/suivi/repartition-suivi";
import { ACTIONS_HISTORIQUE, CHEMIN_HISTORIQUE, FUSEAU_HORAIRE, MODULES_HISTORIQUE, SUIVI_ACTIONS_MONTREES } from "@/lib/constantes";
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

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

export default function PageSuiviUtilisateur({ searchParams }: { searchParams: ParametresRecherche }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <Suspense fallback={<Chargement message={textes.chargement} />}>
        <ContenuSuivi searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const premier = (valeur: string | string[] | undefined) => (Array.isArray(valeur) ? valeur[0] : valeur);

async function ContenuSuivi({ searchParams }: { searchParams: ParametresRecherche }) {
  // Réservé au super administrateur : vérifié ici, jamais seulement dans le menu.
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.estSuperAdmin) return <MessageErreur message={TEXTES_UTILISATEURS.droits} className="text-base" />;

  // Compte suivi lu dans l'adresse (?compte=) : un identifiant invalide ou inconnu affiche « introuvable ».
  const parametres = await searchParams;
  const id = premier(parametres.compte) ?? "";
  if (!z.uuid().safeParse(id).success) return <MessageErreur message={textes.introuvable} className="text-base" />;
  const jours = lirePeriodeSuivi(premier(parametres.jours));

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
      <EnteteSuivi compte={suivi.compte} estEnLigne={suivi.estEnLigne} jours={jours} />
      <ChiffresSuivi suivi={suivi} jours={jours} />
      {/* Frise à gauche, répartitions empilées à droite : tout tient sur un écran d'ordinateur. */}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <FriseSuivi
          entrees={historique.entrees.slice(0, SUIVI_ACTIONS_MONTREES)}
          total={historique.total}
          lienHistorique={`${CHEMIN_HISTORIQUE}${chaineHistorique(recherche)}`}
          aujourdhui={aujourdhui}
        />
        <div className="flex flex-col gap-4">
          <RepartitionSuivi
            titre={textes.parAction}
            parts={repartir(historique.resume, ACTIONS_HISTORIQUE)}
            libelle={(action) => TEXTES_HISTORIQUE.actionsPluriel[action]}
            Icone={(action) => STYLES_ACTIONS[action].Icone}
          />
          <RepartitionSuivi titre={textes.parModule} parts={repartir(suivi.parModule, MODULES_HISTORIQUE)} libelle={(module) => TEXTES_HISTORIQUE.modules[module]} />
        </div>
      </div>
    </>
  );
}
