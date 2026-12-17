"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { enregistrerRegle } from "@/app/(connecte)/programme/horaire-dynamique/actions";
import type { ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { caseSaisie, useFormulaireListe, valeurSaisie, type EtatFormulaireListe } from "@/components/liste/utiliser-formulaire-liste";
import { Bouton } from "@/components/ui/bouton";
import { CaseACocher } from "@/components/ui/case-a-cocher";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import type { OptionSelection } from "@/components/ui/champ-selection";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { COULEUR_REGLE_DEFAUT, COULEURS_REGLE, PLAGES_REGLE_MAX } from "@/lib/constantes";
import { normaliserJours, plagesSeCroisent } from "@/lib/metier/horaire-dynamique";
import { minutesVersHeure } from "@/lib/metier/programme";
import { TEXTES_HORAIRE_DYNAMIQUE as textes } from "@/lib/textes/horaire-dynamique";
import { heureDePlage } from "@/lib/validation/profil-horaire";
import type { RegleHoraireListe } from "@/types";
import { JOURS_OUVRES } from "./choix-jours";
import { PlageRegle, type PlageFormulaire } from "./plage-regle";

/** Création (sans `element`) ou modification d'une règle : code, libellé, active, et ses plages. */
export function FormulaireRegle({ element, profils, onTermine, onAnnuler }: ProprietesFormulaireListe<RegleHoraireListe> & { profils: OptionSelection[] }) {
  const [etat, action, enCours] = useFormulaireListe(enregistrerRegle, onTermine);

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      {element && <input type="hidden" name="id" value={element.id} />}
      <ContenuRegle key={etat.numeroReponse} etat={etat} regle={element} profils={profils} />
      <PiedFormulaire
        message={etat.message}
        enCours={enCours}
        libelle={textes.enregistrer}
        libelleEnCours={textes.enregistrementEnCours}
        libelleAnnuler={textes.annuler}
        onAnnuler={onAnnuler}
      />
    </form>
  );
}

const lireCouleur = (valeur: string) => COULEURS_REGLE.find((couleur) => couleur === valeur) ?? COULEUR_REGLE_DEFAUT;

const plageVide = (cle: string): PlageFormulaire => ({ cle, debut: "", fin: "", profilId: "", jours: JOURS_OUVRES, couleur: COULEUR_REGLE_DEFAUT });

/** Plages de départ : la saisie renvoyée après une erreur, sinon celles de la règle, sinon une plage vide. */
function plagesInitiales(etat: EtatFormulaireListe, regle?: RegleHoraireListe): PlageFormulaire[] {
  const saisie = etat.saisie;
  if (saisie) {
    return saisie.getAll("plage").map((valeur) => {
      const cle = String(valeur);
      const texte = (champ: string) => String(saisie.get(`${champ}-${cle}`) ?? "");
      return { cle, debut: texte("debut"), fin: texte("fin"), profilId: texte("profilId"), jours: saisie.getAll(`jours-${cle}`).map(Number), couleur: lireCouleur(texte("couleur")) };
    });
  }
  if (regle && regle.plages.length > 0) {
    return regle.plages.map((plage, rang) => ({
      cle: `p${rang}`,
      debut: minutesVersHeure(plage.debut),
      fin: minutesVersHeure(plage.fin),
      profilId: plage.profilId,
      jours: plage.jours,
      couleur: plage.couleur,
    }));
  }
  return [plageVide("p0")];
}

/** Numéro (à partir de 1) de la première plage plus haut qui croise chaque plage, ou null. Confort seulement : le serveur revérifie. */
function conflitsDesPlages(plages: PlageFormulaire[]): (number | null)[] {
  const lues = plages.map((plage) => {
    const debut = heureDePlage(plage.debut);
    const fin = heureDePlage(plage.fin);
    return debut !== null && fin !== null && fin > debut ? { debut, fin, jours: normaliserJours(plage.jours) } : null;
  });
  return lues.map((plage, rang) => {
    if (!plage) return null;
    const avant = lues.slice(0, rang).findIndex((autre) => autre !== null && plagesSeCroisent(autre, plage));
    return avant >= 0 ? avant + 1 : null;
  });
}

function ContenuRegle({ etat, regle, profils }: { etat: EtatFormulaireListe; regle?: RegleHoraireListe; profils: OptionSelection[] }) {
  const [code, setCode] = useState(valeurSaisie(etat, "code", regle?.code ?? ""));
  const [libelle, setLibelle] = useState(valeurSaisie(etat, "libelle", regle?.libelle ?? ""));
  const [estActif, setEstActif] = useState(caseSaisie(etat, "estActif", regle?.estActif ?? true));
  const [plages, setPlages] = useState(() => plagesInitiales(etat, regle));
  // Clés jamais réutilisées : une plage retirée ne prête pas ses champs à la suivante.
  const prochaineCle = useRef(plages.length + 1000);
  const erreurs = etat.erreursChamps;
  const conflits = conflitsDesPlages(plages);

  const modifier = (cle: string, modification: Partial<PlageFormulaire>) =>
    setPlages((actuelles) => actuelles.map((plage) => (plage.cle === cle ? { ...plage, ...modification } : plage)));
  const ajouter = () => {
    prochaineCle.current += 1;
    setPlages((actuelles) => [...actuelles, plageVide(`p${prochaineCle.current}`)]);
  };

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <ChampFormulaire nom="code" libelle={textes.code} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={3} required erreur={erreurs?.code} />
        <ChampFormulaire nom="libelle" libelle={textes.libelle} value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={100} required erreur={erreurs?.libelle} />
      </div>
      <CaseACocher nom="estActif" libelle={textes.estActif} checked={estActif} onChange={(e) => setEstActif(e.target.checked)} />

      <section className="flex flex-col gap-3" aria-label={textes.plages}>
        <h3 className="text-sm font-semibold text-texte">{textes.plages}</h3>
        {plages.map((plage, rang) => (
          <PlageRegle
            key={plage.cle}
            plage={plage}
            numero={rang + 1}
            profils={profils}
            erreurs={erreurs}
            conflit={conflits[rang]}
            onChanger={(modification) => modifier(plage.cle, modification)}
            onRetirer={plages.length > 1 ? () => setPlages((actuelles) => actuelles.filter((autre) => autre.cle !== plage.cle)) : undefined}
          />
        ))}
        <MessageErreur message={erreurs?.plages} />
        {plages.length < PLAGES_REGLE_MAX && (
          <Bouton type="button" variante="contour" onClick={ajouter} className="w-full sm:w-fit">
            <Plus className="size-5" aria-hidden="true" />
            {textes.ajouterPlage}
          </Bouton>
        )}
      </section>
    </div>
  );
}
