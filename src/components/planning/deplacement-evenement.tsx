"use client";

import { createContext, useContext, useState, useTransition, type DragEvent, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { deplacerEvenementPlanning } from "@/app/(connecte)/consultation/planning/actions";
import { Bouton } from "@/components/ui/bouton";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { PiedFenetre } from "@/components/ui/pied-fenetre";
import { formaterJour } from "@/lib/formats";
import { periodeDeplacee, type Periode } from "@/lib/metier/deplacement-evenement";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";

const textes = TEXTES_PLANNING.deplacement;

/** Événement pris dans une case : sa saisie entière, et le jour d'où il a été pris. */
type Prise = { employeId: string; saisieId: string; evenement: string; periode: Periode; depuis: string };
type Demande = Prise & { vers: string };

type Contexte = {
  prise: Prise | null;
  prendre: (prise: Prise | null) => void;
  deposer: (employeId: string, vers: string) => void;
};

const ContexteDeplacement = createContext<Contexte | null>(null);

const periodeLisible = ({ debut, fin }: Periode) => textes.periode(formaterJour(debut), formaterJour(fin));

/**
 * Zone du planning où un super administrateur (`actif`) déplace un événement à la souris : la
 * saisie entière suit la case visée, après confirmation ; le serveur revérifie tout.
 */
export function ZoneDeplacement({ actif, children }: { actif: boolean; children: ReactNode }) {
  const [prise, prendre] = useState<Prise | null>(null);
  const [demande, setDemande] = useState<Demande | null>(null);
  const [retour, setRetour] = useState<{ ok: boolean; message: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  if (!actif) return children;

  const deposer = (employeId: string, vers: string) => {
    if (prise && prise.employeId === employeId && periodeDeplacee(prise.periode, prise.depuis, vers)) {
      setRetour(null);
      setDemande({ ...prise, vers });
    }
    prendre(null);
  };

  const confirmer = () => {
    if (!demande) return;
    demarrer(async () => {
      const resultat = await deplacerEvenementPlanning({ saisieId: demande.saisieId, depuis: demande.depuis, vers: demande.vers });
      setRetour(resultat);
      if (resultat.ok) setDemande(null);
    });
  };

  const apres = demande && periodeDeplacee(demande.periode, demande.depuis, demande.vers);
  return (
    <ContexteDeplacement.Provider value={{ prise, prendre, deposer }}>
      <div role="status" aria-live="polite">
        {retour?.ok && <MessageSucces message={retour.message} />}
      </div>
      {children}
      <FenetreModale ouverte={demande !== null} onFermer={() => !enCours && setDemande(null)} titre={textes.titre} libelleFermer={textes.fermer}>
        {demande && apres && (
          <>
            <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
              <p className="text-base text-texte">{textes.question(demande.evenement, periodeLisible(demande.periode), periodeLisible(apres))}</p>
              <div role="alert" aria-live="assertive">
                {retour && !retour.ok && <MessageErreur message={retour.message} />}
              </div>
            </div>
            <PiedFenetre>
              <Bouton onClick={confirmer} disabled={enCours} data-focus-initial>
                {enCours && <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {enCours ? textes.enCours : textes.deplacer}
              </Bouton>
              <Bouton variante="contour" onClick={() => setDemande(null)} disabled={enCours}>
                {textes.annuler}
              </Bouton>
            </PiedFenetre>
          </>
        )}
      </FenetreModale>
    </ContexteDeplacement.Provider>
  );
}

/**
 * Case du planning : on y prend l'événement retenu (s'il en a un) et on y dépose celui pris dans
 * une case du même employé. Hors d'une zone active, la case est rendue telle quelle.
 */
export function CaseDeplacable({
  employeId,
  jour,
  saisie,
  evenement,
  className,
  children,
}: {
  employeId: string;
  jour: string;
  saisie: Periode & { id: string } | null;
  evenement: string | null;
  className?: string;
  children: ReactNode;
}) {
  const contexte = useContext(ContexteDeplacement);
  const [estVisee, setEstVisee] = useState(false);
  if (!contexte) return children;
  const { prise, prendre, deposer } = contexte;
  const accepte = prise !== null && prise.employeId === employeId && prise.depuis !== jour;

  const commencer = (evenementGlisse: DragEvent) => {
    if (!saisie || !evenement) return;
    evenementGlisse.dataTransfer.effectAllowed = "move";
    evenementGlisse.dataTransfer.setData("text/plain", evenement);
    prendre({ employeId, saisieId: saisie.id, evenement, periode: { debut: saisie.debut, fin: saisie.fin }, depuis: jour });
  };
  const survoler = (evenementGlisse: DragEvent) => {
    if (!accepte) return;
    evenementGlisse.preventDefault();
    evenementGlisse.dataTransfer.dropEffect = "move";
    setEstVisee(true);
  };

  return (
    <div
      draggable={saisie !== null}
      onDragStart={commencer}
      onDragEnd={() => prendre(null)}
      onDragOver={survoler}
      onDragLeave={() => setEstVisee(false)}
      onDrop={(evenementGlisse) => {
        evenementGlisse.preventDefault();
        setEstVisee(false);
        deposer(employeId, jour);
      }}
      className={cn(className, saisie && "cursor-grab active:cursor-grabbing", estVisee && "rounded-lg outline-2 outline-offset-1 outline-primaire")}
    >
      {children}
    </div>
  );
}
