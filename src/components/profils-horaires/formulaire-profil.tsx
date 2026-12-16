"use client";

import { useState } from "react";
import { BedDouble, Briefcase } from "lucide-react";
import { enregistrerProfil } from "@/app/(connecte)/programme/profils-horaires/actions";
import type { ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { caseSaisie, useFormulaireListe, valeurSaisie } from "@/components/liste/utiliser-formulaire-liste";
import { CaseACocher } from "@/components/ui/case-a-cocher";
import { ChoixCartes, type OptionCarte } from "@/components/ui/choix-cartes";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { LONGUEUR_MAX_CODE_PROFIL, LONGUEUR_MAX_NOM_PROGRAMME } from "@/lib/constantes";
import { PLAGES_JOURNEE_TYPE, TYPES_PLAGE, type TypePlage } from "@/lib/metier/profil-horaire";
import { TEXTES_PROFILS } from "@/lib/textes/profils-horaires";
import { lireTexte } from "@/lib/validation/commun";
import type { ProfilHoraire } from "@/types";
import { ChoixCouleurProfil } from "./choix-couleur-profil";
import { EditeurPlages, heureALHorloge, versSaisie, type SaisiePlages } from "./editeur-plages";

const { champs, types } = TEXTES_PROFILS;

/** Plages de départ : la dernière saisie après une erreur, sinon le profil, sinon le modèle de 8 h. */
function plagesInitiales(saisie: FormData | undefined, profil: ProfilHoraire | undefined): SaisiePlages {
  if (!saisie) return versSaisie(profil && profil.plages.length > 0 ? profil.plages : PLAGES_JOURNEE_TYPE);
  const fenetre = lireTexte(saisie.get("fenetre")) === "nuit" ? "nuit" : "jour";
  const types = saisie.getAll("plageType").map(lireTexte);
  const validees = saisie.getAll("plageValidee").map(lireTexte);
  const lignes = saisie.getAll("plageFin").map((fin, rang) => ({
    fin: heureALHorloge(lireTexte(fin), fenetre),
    type: TYPES_PLAGE.find((type) => type === types[rang]) ?? ("interdite" as TypePlage),
    validee: validees[rang] ? heureALHorloge(validees[rang], fenetre) : "",
  }));
  // De midi à midi, la première plage est la matinée libre, ajoutée à l'envoi.
  return { fenetre, lignes: fenetre === "nuit" ? lignes.slice(1) : lignes };
}

const OPTIONS_TYPE: OptionCarte<"travail" | "repos">[] = [
  { valeur: "travail", libelle: types.travail, Icone: Briefcase },
  { valeur: "repos", libelle: types.repos, Icone: BedDouble },
];

/** Création (sans `element`) ou modification d'un profil horaire. */
export function FormulaireProfil({ element, onTermine, onAnnuler }: ProprietesFormulaireListe<ProfilHoraire>) {
  const [etat, action, enCours] = useFormulaireListe(enregistrerProfil, onTermine);
  const erreurs = etat.erreursChamps;
  const typeInitial = valeurSaisie(etat, "type", element?.type ?? "travail") === "repos" ? "repos" : "travail";
  const [type, setType] = useState<"travail" | "repos">(typeInitial);
  const repas = (nom: "repasMinimumMinutes" | "repasMaximumMinutes") => valeurSaisie(etat, nom, element?.[nom] != null ? String(element[nom]) : "");

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      {element && <input type="hidden" name="id" value={element.id} />}
      <div key={etat.numeroReponse} className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
          <ChampFormulaire nom="code" libelle={champs.code} defaultValue={valeurSaisie(etat, "code", element?.code ?? "")} maxLength={LONGUEUR_MAX_CODE_PROFIL} autoComplete="off" autoCapitalize="characters" spellCheck={false} required className="uppercase" erreur={erreurs?.code} data-focus-initial />
          <ChampFormulaire nom="nom" libelle={champs.nom} defaultValue={valeurSaisie(etat, "nom", element?.nom ?? "")} maxLength={LONGUEUR_MAX_NOM_PROGRAMME} autoComplete="off" required erreur={erreurs?.nom} />
        </div>

        <ChoixCartes nom="type" legende={champs.type} options={OPTIONS_TYPE} valeur={type} onChanger={setType} />
        <MessageErreur message={erreurs?.type} />

        {type === "travail" ? (
          <>
            <ChoixCouleurProfil couleur={valeurSaisie(etat, "couleurFond", element?.couleurFond ?? "") || null} erreur={erreurs?.couleurFond} />
            <CaseACocher nom="estBadge" libelle={champs.estBadge} defaultChecked={caseSaisie(etat, "estBadge", element?.estBadge ?? true)} />
            <EditeurPlages initiales={plagesInitiales(etat.saisie, element)} erreur={erreurs?.plages} />
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-2 text-base font-semibold text-marine">{champs.repas}</legend>
              <ChampFormulaire nom="repasMinimumMinutes" libelle={champs.repasMinimum} defaultValue={repas("repasMinimumMinutes")} inputMode="numeric" maxLength={3} erreur={erreurs?.repasMinimumMinutes} className="tabular-nums" />
              <ChampFormulaire nom="repasMaximumMinutes" libelle={champs.repasMaximum} defaultValue={repas("repasMaximumMinutes")} inputMode="numeric" maxLength={3} erreur={erreurs?.repasMaximumMinutes} className="tabular-nums" />
            </fieldset>
          </>
        ) : (
          <p className="rounded-lg border border-bordure bg-fond p-4 text-base text-texte-secondaire">{TEXTES_PROFILS.journeeRepos}</p>
        )}
      </div>
      <PiedFormulaire
        message={etat.message}
        enCours={enCours}
        libelle={TEXTES_PROFILS.enregistrer}
        libelleEnCours={TEXTES_PROFILS.enregistrementEnCours}
        libelleAnnuler={TEXTES_PROFILS.annuler}
        onAnnuler={onAnnuler}
      />
    </form>
  );
}
