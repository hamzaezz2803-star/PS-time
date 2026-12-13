"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { enregistrerRegle } from "@/app/(connecte)/programme/horaire-dynamique/actions";
import type { ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { caseSaisie, useFormulaireListe, valeurSaisie, type EtatFormulaireListe } from "@/components/liste/utiliser-formulaire-liste";
import { CaseACocher } from "@/components/ui/case-a-cocher";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { ChampSelection, type OptionSelection } from "@/components/ui/champ-selection";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { COULEUR_REGLE_DEFAUT, COULEURS_REGLE, type CouleurRegle } from "@/lib/constantes";
import { normaliserJours, regleEnConflit } from "@/lib/metier/horaire-dynamique";
import { minutesVersHeure } from "@/lib/metier/programme";
import { TEXTES_HORAIRE_DYNAMIQUE as textes } from "@/lib/textes/horaire-dynamique";
import { heureDePlage } from "@/lib/validation/profil-horaire";
import { cn } from "@/lib/utils";
import type { RegleHoraireListe } from "@/types";
import { ChoixJours, JOURS_OUVRES } from "./choix-jours";
import { ChoixCouleurRegle } from "./couleur-regle";


/** Création (sans `element`) ou modification d'une règle : fenêtre, profil, jours, active. */
export function FormulaireRegle({
  element,
  regles,
  profils,
  onTermine,
  onAnnuler,
}: ProprietesFormulaireListe<RegleHoraireListe> & { regles: RegleHoraireListe[]; profils: OptionSelection[] }) {
  const [etat, action, enCours] = useFormulaireListe(enregistrerRegle, onTermine);

  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      {element && <input type="hidden" name="id" value={element.id} />}
      <ContenuRegle key={etat.numeroReponse} etat={etat} regle={element} regles={regles} profils={profils} />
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

function joursInitiaux(etat: EtatFormulaireListe, regle?: RegleHoraireListe): number[] {
  if (etat.saisie) return etat.saisie.getAll("jours").map(Number);
  return regle?.jours ?? JOURS_OUVRES;
}

function ContenuRegle({
  etat,
  regle,
  regles,
  profils,
}: {
  etat: EtatFormulaireListe;
  regle?: RegleHoraireListe;
  regles: RegleHoraireListe[];
  profils: OptionSelection[];
}) {
  const [debut, setDebut] = useState(valeurSaisie(etat, "debut", regle ? minutesVersHeure(regle.debut) : ""));
  const [fin, setFin] = useState(valeurSaisie(etat, "fin", regle ? minutesVersHeure(regle.fin) : ""));
  const [jours, setJours] = useState(() => joursInitiaux(etat, regle));
  const [estActif, setEstActif] = useState(caseSaisie(etat, "estActif", regle?.estActif ?? true));
  const [profilId, setProfilId] = useState(valeurSaisie(etat, "profilId", regle?.profilId ?? ""));
  const [couleur, setCouleur] = useState<CouleurRegle>(() => {
    const saisie = valeurSaisie(etat, "couleur", regle?.couleur ?? COULEUR_REGLE_DEFAUT);
    return COULEURS_REGLE.find((element) => element === saisie) ?? COULEUR_REGLE_DEFAUT;
  });
  const erreurs = etat.erreursChamps;
  // Libellé d'option « CODE · Nom » : sert seulement à l'aperçu de la pastille.
  const [codeApercu, ...nomApercu] = (profils.find((profil) => profil.valeur === profilId)?.libelle ?? textes.profil).split(" · ");

  // Confort seulement : la vérification qui compte est refaite par le serveur.
  const minutesDebut = heureDePlage(debut);
  const minutesFin = heureDePlage(fin);
  const conflit =
    minutesDebut !== null && minutesFin !== null && minutesFin > minutesDebut
      ? regleEnConflit({ id: regle?.id ?? "", debut: minutesDebut, fin: minutesFin, jours: normaliserJours(jours), profilId: "", estActif }, regles)
      : null;


  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <ChampFormulaire nom="debut" libelle={textes.heureDebut} type="time" value={debut} onChange={(e) => setDebut(e.target.value)} required erreur={erreurs?.debut} />
        <ChampFormulaire nom="fin" libelle={textes.heureFin} type="time" value={fin} onChange={(e) => setFin(e.target.value)} required erreur={erreurs?.fin} />
      </div>

      <ChampSelection nom="profilId" libelle={textes.profil} options={profils} optionVide={textes.choisirProfil} value={profilId} onChange={(e) => setProfilId(e.target.value)} erreur={erreurs?.profilId} />

      <ChoixCouleurRegle valeur={couleur} onChange={setCouleur} apercu={{ code: nomApercu.length > 0 ? codeApercu : "", nom: nomApercu.length > 0 ? nomApercu.join(" · ") : codeApercu }} />
      <MessageErreur message={erreurs?.couleur} />

      <ChoixJours legende={textes.jours} jours={jours} onChanger={setJours} />

      <CaseACocher nom="estActif" libelle={textes.estActif} checked={estActif} onChange={(e) => setEstActif(e.target.checked)} />

      {conflit && (
        <p role="status" className="flex items-start gap-2.5 rounded-lg border border-attention/40 bg-attention/5 p-3 text-sm text-texte">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-attention" aria-hidden="true" />
          {textes.conflitClient(conflit.nom)}
        </p>
      )}
      <MessageErreur message={erreurs?.jours} />
    </div>
  );
}
