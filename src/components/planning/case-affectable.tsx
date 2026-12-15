"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import { CalendarClock, X } from "lucide-react";
import { formaterJour } from "@/lib/formats";
import type { JourPlanning } from "@/lib/metier/planning-consultation";
import { TEXTES_PLANNING } from "@/lib/textes/planning";
import { cn } from "@/lib/utils";
import { useAffectation } from "./affectation-evenement";

const textes = TEXTES_PLANNING.affectation;
const textesProfils = TEXTES_PLANNING.profils;
const CLASSES_BOUTON_COIN = "absolute z-10 flex items-center justify-center rounded-md border border-bordure bg-surface text-texte-secondaire shadow-carte focus-visible:outline-2 focus-visible:outline-primaire";

/**
 * Case du Planning : y déposer l'événement ou le profil glissé, ou, une fois l'un d'eux choisi, un
 * bouton couvre la case pour l'y poser (clic, toucher, Entrée). Une croix à droite retire l'événement
 * posé ; à gauche, une croix retire le profil posé. Hors d'une zone active, la case est rendue telle quelle.
 */
export function CaseAffectable({ jour, employeId, compacte = false, children }: { jour: JourPlanning; employeId: string; compacte?: boolean; children: ReactNode }) {
  const contexte = useAffectation();
  const [estVisee, setEstVisee] = useState(false);
  if (!contexte) return children;
  const { choisi, enCours, affecter, demanderRetrait } = contexte;
  const justification = jour.evenement?.justification ?? null;
  const date = formaterJour(jour.jour);
  const taille = compacte ? "size-5" : "size-11 md:size-6";
  const icone = compacte ? "size-3" : "size-4";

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
          aria-label={(choisi.sorte === "profil" ? textesProfils.affecterIci : textes.affecterIci)(`${choisi.element.code} : ${choisi.element.nom}`, date)}
          className="absolute inset-0 z-10 cursor-copy rounded-lg bg-primaire/5 hover:bg-primaire/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primaire"
        />
      )}
      {justification && jour.evenement && !choisi && (
        <button
          type="button"
          onClick={() => demanderRetrait({ sorte: "evenement", id: justification, libelle: `${jour.evenement?.code} : ${jour.evenement?.nom}`, jour: jour.jour })}
          disabled={enCours}
          aria-label={textes.retirer(`${jour.evenement.code} : ${jour.evenement.nom}`)}
          title={textes.retirer(`${jour.evenement.code} : ${jour.evenement.nom}`)}
          className={cn(CLASSES_BOUTON_COIN, "hover:border-erreur hover:text-erreur", taille, compacte ? "-top-1 -right-1" : "top-1 right-1")}
        >
          <X className={icone} aria-hidden="true" />
        </button>
      )}
      {jour.profilJour && !choisi && (
        <button
          type="button"
          onClick={() => jour.profilJour && demanderRetrait({ sorte: "profil", id: jour.profilJour, libelle: jour.profilCode ?? "", jour: jour.jour })}
          disabled={enCours}
          aria-label={textesProfils.retirer(date)}
          title={`${textesProfils.modifie} · ${textesProfils.retirer(date)}`}
          className={cn(CLASSES_BOUTON_COIN, "group/profil text-primaire hover:border-erreur hover:text-erreur", taille, compacte ? "-top-1 -left-1" : "top-1 left-1")}
        >
          <CalendarClock className={cn(icone, "group-hover/profil:hidden")} aria-hidden="true" />
          <X className={cn(icone, "hidden group-hover/profil:block")} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
