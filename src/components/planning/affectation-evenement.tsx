"use client";

import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { affecterEvenementJour, affecterProfilJour, retirerEvenementJour, retirerProfilJour, type ResultatActionPlanning } from "@/app/(connecte)/consultation/planning/actions";
import { Bouton } from "@/components/ui/bouton";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { PiedFenetre } from "@/components/ui/pied-fenetre";
import { formaterJour } from "@/lib/formats";
import { EFFETS_LISIBLES } from "@/lib/textes/evenements";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import type { EvenementPlanningBarre, ProfilPlanningBarre } from "@/types";
import { BarreAffectation, type ElementBarre } from "./barre-affectation";

const textes = TEXTES_PLANNING.affectation;
const textesProfils = TEXTES_PLANNING.profils;

/** Ce qui est choisi dans une carte : un événement ou un profil horaire. */
type Choix = { sorte: "evenement" | "profil"; element: ElementBarre };

/** Ce qui est à retirer d'une journée, en attente de confirmation. */
type Retrait = { sorte: "evenement" | "profil"; id: string; libelle: string; jour: string };

type Contexte = {
  choisi: Choix | null;
  enCours: boolean;
  affecter: (employeId: string, jour: string) => void;
  demanderRetrait: (retrait: Retrait) => void;
};

const ContexteAffectation = createContext<Contexte | null>(null);

const versBarreEvenement = (evenement: EvenementPlanningBarre): ElementBarre => ({ ...evenement, detail: EFFETS_LISIBLES[evenement.effet] });
const versBarreProfil = (profil: ProfilPlanningBarre): ElementBarre => ({ ...profil, detail: profil.estRepos ? textesProfils.repos : textesProfils.travail });

/**
 * Zone du Planning où le super administrateur (`actif`) pose un événement ou un profil horaire sur
 * une journée, ou le retire. Pour les autres comptes, rien n'est affiché ; le serveur revérifie tout.
 */
export function ZoneAffectation({ actif, evenements, profils, children }: { actif: boolean; evenements: EvenementPlanningBarre[]; profils: ProfilPlanningBarre[]; children: ReactNode }) {
  const [choisi, choisir] = useState<Choix | null>(null);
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
    const { sorte, element } = choisi;
    choisir(null);
    lancer(() => (sorte === "evenement" ? affecterEvenementJour({ employeId, evenementId: element.id, jour }) : affecterProfilJour({ employeId, profilId: element.id, jour })));
  };
  const confirmerRetrait = () =>
    retrait && lancer(() => (retrait.sorte === "evenement" ? retirerEvenementJour({ saisieId: retrait.id }) : retirerProfilJour({ id: retrait.id })), () => setRetrait(null));
  const choisirDans = (sorte: Choix["sorte"]) => (element: ElementBarre | null) => choisir(element ? { sorte, element } : null);
  const choisiDe = (sorte: Choix["sorte"]) => (choisi?.sorte === sorte ? choisi.element : null);

  return (
    <ContexteAffectation.Provider value={{ choisi, enCours, affecter, demanderRetrait: (demande) => (setRetour(null), setRetrait(demande)) }}>
      {/* Messages gardés dans le même bloc : vides, ils n'ajoutent aucun espace. */}
      <div>
        {evenements.length + profils.length > 0 && (
          <div className="divide-y divide-bordure rounded-xl border border-bordure bg-surface px-3 shadow-carte sm:px-4">
            <BarreAffectation titre={textes.barre} elements={evenements.map(versBarreEvenement)} choisi={choisiDe("evenement")} onChoisir={choisirDans("evenement")} enCours={enCours} />
            <BarreAffectation titre={textesProfils.barre} elements={profils.map(versBarreProfil)} choisi={choisiDe("profil")} onChoisir={choisirDans("profil")} enCours={enCours} />
          </div>
        )}
        <div role="status" aria-live="polite" className="not-empty:mt-3">{retour?.ok && <MessageSucces message={retour.message} />}</div>
        <div role="alert" aria-live="assertive" className="not-empty:mt-3">{retour && !retour.ok && !retrait && <MessageErreur message={retour.message} className="text-base" />}</div>
      </div>
      {children}
      <FenetreModale ouverte={retrait !== null} onFermer={() => !enCours && setRetrait(null)} titre={retrait?.sorte === "profil" ? textesProfils.titreRetrait : textes.titreRetrait} libelleFermer={textes.fermer}>
        {retrait && (
          <>
            <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
              <p className="text-base text-texte">
                {retrait.sorte === "profil" ? textesProfils.questionRetrait(formaterJour(retrait.jour)) : textes.questionRetrait(retrait.libelle, formaterJour(retrait.jour))}
              </p>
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

/** Contexte de la zone d'affectation, ou null hors d'une zone active (compte sans ce droit). */
export const useAffectation = () => useContext(ContexteAffectation);
