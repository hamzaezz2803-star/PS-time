"use client";

import { createContext, useContext, useEffect, useState, useTransition, type DragEvent, type ReactNode } from "react";
import { LoaderCircle, X } from "lucide-react";
import { affecterEvenementJour, retirerEvenementJour, type ResultatActionPlanning } from "@/app/(connecte)/consultation/planning/actions";
import { Bouton } from "@/components/ui/bouton";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { PiedFenetre } from "@/components/ui/pied-fenetre";
import { formaterJour } from "@/lib/formats";
import type { JourPlanning } from "@/lib/metier/planning-consultation";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";
import type { EvenementPlanningBarre } from "@/types";
import { BarreEvenements } from "./barre-evenements";

const textes = TEXTES_PLANNING.affectation;

/** Événement à retirer d'une journée, en attente de confirmation. */
type Retrait = { saisieId: string; evenement: string; jour: string };

type Contexte = {
  /** Événement choisi dans la barre (glissé, ou cliqué puis posé d'un clic ou d'Entrée). */
  choisi: EvenementPlanningBarre | null;
  enCours: boolean;
  affecter: (employeId: string, jour: string) => void;
  demanderRetrait: (retrait: Retrait) => void;
};

const ContexteAffectation = createContext<Contexte | null>(null);

/**
 * Zone du Planning où le super administrateur (`actif`) affecte un événement de la barre à une
 * journée, ou le retire. Pour les autres comptes, rien n'est affiché ; le serveur revérifie tout.
 */
export function ZoneAffectation({ actif, evenements, children }: { actif: boolean; evenements: EvenementPlanningBarre[]; children: ReactNode }) {
  const [choisi, choisir] = useState<EvenementPlanningBarre | null>(null);
  const [retrait, setRetrait] = useState<Retrait | null>(null);
  const [retour, setRetour] = useState<ResultatActionPlanning | null>(null);
  const [enCours, demarrer] = useTransition();

  // Échap annule le choix en cours (sauf pendant la confirmation d'un retrait).
  useEffect(() => {
    if (!choisi || retrait) return;
    const surTouche = (evenement: KeyboardEvent) => evenement.key === "Escape" && choisir(null);
    document.addEventListener("keydown", surTouche);
    return () => document.removeEventListener("keydown", surTouche);
  }, [choisi, retrait]);

  if (!actif) return children;

  const lancer = (action: () => Promise<ResultatActionPlanning>, apres?: () => void) =>
    demarrer(async () => {
      const resultat = await action();
      setRetour(resultat);
      if (resultat.ok) apres?.();
    });

  const affecter = (employeId: string, jour: string) => {
    if (!choisi || enCours) return;
    const evenementId = choisi.id;
    choisir(null);
    lancer(() => affecterEvenementJour({ employeId, evenementId, jour }));
  };
  const confirmerRetrait = () => retrait && lancer(() => retirerEvenementJour({ saisieId: retrait.saisieId }), () => setRetrait(null));

  return (
    <ContexteAffectation.Provider value={{ choisi, enCours, affecter, demanderRetrait: (demande) => (setRetour(null), setRetrait(demande)) }}>
      <BarreEvenements evenements={evenements} choisi={choisi} onChoisir={choisir} enCours={enCours} />
      <div role="status" aria-live="polite">{retour?.ok && <MessageSucces message={retour.message} />}</div>
      <div role="alert" aria-live="assertive">{retour && !retour.ok && !retrait && <MessageErreur message={retour.message} className="text-base" />}</div>
      {children}
      <FenetreModale ouverte={retrait !== null} onFermer={() => !enCours && setRetrait(null)} titre={textes.titreRetrait} libelleFermer={textes.fermer}>
        {retrait && (
          <>
            <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
              <p className="text-base text-texte">{textes.questionRetrait(retrait.evenement, formaterJour(retrait.jour))}</p>
              <div role="alert" aria-live="assertive">{retour && !retour.ok && <MessageErreur message={retour.message} />}</div>
            </div>
            <PiedFenetre>
              <Bouton onClick={confirmerRetrait} disabled={enCours} data-focus-initial>
                {enCours && <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {enCours ? textes.enCours : textes.confirmerRetrait}
              </Bouton>
              <Bouton variante="contour" onClick={() => setRetrait(null)} disabled={enCours}>
                {textes.annuler}
              </Bouton>
            </PiedFenetre>
          </>
        )}
      </FenetreModale>
    </ContexteAffectation.Provider>
  );
}

/**
 * Case du Planning : y déposer l'événement glissé, ou, une fois un événement choisi, un bouton
 * couvre la case pour l'y poser (clic, toucher, Entrée). Une journée justifiée porte une croix
 * pour retirer l'événement. Hors d'une zone active, la case est rendue telle quelle.
 */
export function CaseAffectable({ jour, employeId, compacte = false, children }: { jour: JourPlanning; employeId: string; compacte?: boolean; children: ReactNode }) {
  const contexte = useContext(ContexteAffectation);
  const [estVisee, setEstVisee] = useState(false);
  if (!contexte) return children;
  const { choisi, enCours, affecter, demanderRetrait } = contexte;
  const justification = jour.evenement?.justification ?? null;
  const date = formaterJour(jour.jour);

  const survoler = (evenementGlisse: DragEvent) => {
    if (!choisi) return;
    evenementGlisse.preventDefault();
    evenementGlisse.dataTransfer.dropEffect = "copy";
    setEstVisee(true);
  };

  return (
    <div
      className={cn("relative h-full", estVisee && "rounded-lg outline-2 outline-offset-1 outline-primaire")}
      onDragOver={survoler}
      onDragLeave={() => setEstVisee(false)}
      onDrop={(evenementGlisse) => {
        evenementGlisse.preventDefault();
        setEstVisee(false);
        affecter(employeId, jour.jour);
      }}
    >
      {children}
      {choisi && (
        <button
          type="button"
          onClick={() => affecter(employeId, jour.jour)}
          disabled={enCours}
          aria-label={textes.affecterIci(`${choisi.code} : ${choisi.nom}`, date)}
          className="absolute inset-0 z-10 cursor-copy rounded-lg bg-primaire/5 hover:bg-primaire/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primaire"
        />
      )}
      {justification && jour.evenement && !choisi && (
        <button
          type="button"
          onClick={() => demanderRetrait({ saisieId: justification, evenement: `${jour.evenement?.code} : ${jour.evenement?.nom}`, jour: jour.jour })}
          disabled={enCours}
          aria-label={textes.retirer(`${jour.evenement.code} : ${jour.evenement.nom}`)}
          title={textes.retirer(`${jour.evenement.code} : ${jour.evenement.nom}`)}
          className={cn(
            "absolute z-10 flex items-center justify-center rounded-md border border-bordure bg-surface text-texte-secondaire shadow-carte hover:border-erreur hover:text-erreur focus-visible:outline-2 focus-visible:outline-primaire",
            compacte ? "-top-1 -right-1 size-5" : "top-1 right-1 size-11 md:size-6",
          )}
        >
          <X className={compacte ? "size-3" : "size-4"} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
