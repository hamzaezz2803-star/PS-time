import type { Metadata } from "next";
import { Suspense } from "react";
import { UserRoundSearch } from "lucide-react";
import { z } from "zod";
import { BarreSelection } from "@/components/detail-jour/barre-selection";
import { CarteEvenementsJour } from "@/components/absences/carte-evenements-jour";
import { CartePointages } from "@/components/detail-jour/carte-pointages";
import { EnTeteEmploye } from "@/components/detail-jour/cartes-jour";
import { CompteursJour } from "@/components/detail-jour/compteurs-jour";
import { NavigationDetail, ZoneDetail, type SelectionDetail } from "@/components/detail-jour/navigation-detail";
import { Chargement } from "@/components/ui/chargement";
import { EnTetePage } from "@/components/ui/en-tete-page";
import { MessageErreur } from "@/components/ui/message-erreur";
import { formaterJour } from "@/lib/formats";
import { aujourdhuiLocal } from "@/lib/donnees/compteurs-calcul";
import { chargerDetailJour } from "@/lib/donnees/detail-jour";
import { listerEvenementsSaisissables } from "@/lib/donnees/absences";
import { listerEmployesSelection } from "@/lib/donnees/groupes";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { peutAcceder } from "@/lib/metier/droits";
import { TEXTES_DETAIL_JOUR as textes } from "@/lib/textes/detail-jour";

export const metadata: Metadata = { title: textes.titrePage };

type ParametresRecherche = Promise<Record<string, string | string[] | undefined>>;

/** Sélection lue dans l'URL et validée ; une valeur invalide reprend sa valeur par défaut. */
function lireSelection(parametres: Record<string, string | string[] | undefined>, aujourdhui: string): SelectionDetail {
  const texte = (nom: string) => (typeof parametres[nom] === "string" ? (parametres[nom] as string) : "");
  const employe = z.uuid().safeParse(texte("employe"));
  return {
    employe: employe.success ? employe.data : null,
    date: /^\d{4}-\d{2}-\d{2}$/.test(texte("date")) ? texte("date") : aujourdhui,
  };
}

export default function PageDetailJour({ searchParams }: { searchParams: ParametresRecherche }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <EnTetePage titre={textes.titrePage} />
      <Suspense fallback={<Chargement message={textes.chargement} />}>
        <ContenuDetailJour searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ContenuDetailJour({ searchParams }: { searchParams: ParametresRecherche }) {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutAcceder(utilisateur, "detail_jour")) return <MessageErreur message={textes.droits} className="text-base" />;

  const aujourdhui = aujourdhuiLocal();
  const selection = lireSelection(await searchParams, aujourdhui);
  const employes = await listerEmployesSelection();

  return (
    <NavigationDetail selection={selection}>
      <BarreSelection employes={employes} aujourdhui={aujourdhui} />
      <ZoneDetail>
        {selection.employe ? (
          <Detail selection={{ ...selection, employe: selection.employe }} peutCorriger={peutAcceder(utilisateur, "pointages_manuels")} peutSaisirEvenement={peutAcceder(utilisateur, "absences")} />
        ) : (
          <AucunEmploye />
        )}
      </ZoneDetail>
    </NavigationDetail>
  );
}

function AucunEmploye() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-bordure-champ bg-surface px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-ciel text-primaire ring-8 ring-ciel/40">
        <UserRoundSearch className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-1 text-base font-semibold text-texte">{textes.vide.titre}</p>
      <p className="max-w-sm text-sm text-texte-secondaire">{textes.vide.detail}</p>
    </div>
  );
}

/** `peutCorriger` : page Pointage manuel ; `peutSaisirEvenement` : page Saisie des événements (revérifiées par chaque action). */
async function Detail({ selection, peutCorriger, peutSaisirEvenement }: { selection: SelectionDetail & { employe: string }; peutCorriger: boolean; peutSaisirEvenement: boolean }) {
  let resultat;
  let saisissables;
  try {
    [resultat, saisissables] = await Promise.all([chargerDetailJour(selection.employe, selection.date), peutSaisirEvenement ? listerEvenementsSaisissables() : null]);
  } catch (erreur) {
    console.error("Échec du chargement du détail jour", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return <MessageErreur message={textes.echec} className="text-base" />;
  }
  if (!resultat.ok) return <MessageErreur message={textes.erreurs[resultat.erreur]} className="text-base" />;

  const { detail } = resultat;
  return (
    <>
      <EnTeteEmploye detail={detail} />
      <CartePointages
        pointages={detail.pointages}
        horaire={detail.horaire}
        nuitEntamee={detail.nuitEntamee}
        correction={peutCorriger ? { employeId: detail.employe.id, date: detail.date } : undefined}
      />
      {(saisissables || detail.evenements.length > 0) && (
        <CarteEvenementsJour
          // Autre employé ou autre jour : la carte repart de ses propres événements.
          key={`${detail.employe.id}-${detail.date}`}
          evenements={detail.evenements}
          correction={saisissables ? { employeId: detail.employe.id, matricule: detail.employe.matricule, date: detail.date, saisissables, dureePrevueMinutes: detail.horaire?.dureePrevue ?? null } : undefined}
        />
      )}
      <CompteursJour detail={detail} />
    </>
  );
}
