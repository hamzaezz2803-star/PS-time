"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CalendarHeart, ChevronLeft, ChevronRight, Flag, LoaderCircle } from "lucide-react";
import { ajouterNationaux, supprimerJourFerie } from "@/app/(connecte)/administration/jours-feries/actions";
import { GestionListe, type ColonneListe } from "@/components/liste/gestion-liste";
import { Bouton } from "@/components/ui/bouton";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { CHEMIN_JOURS_FERIES } from "@/lib/constantes";
import type { JourFerie } from "@/lib/donnees/jours-feries";
import { formaterJour } from "@/lib/formats";
import { TEXTES_JOURS_FERIES as textes } from "@/lib/textes/jours-feries";
import type { EtatFormulaire } from "@/types";
import { FormulaireJourFerie } from "./formulaire-jour-ferie";

const COLONNES: ColonneListe<JourFerie>[] = [
  { titre: textes.colonnes.jour, rendu: (ferie) => <span className="tabular-nums">{formaterJour(ferie.jour)}</span> },
  { titre: textes.colonnes.nom, rendu: (ferie) => ferie.nom },
];

const LIEN_ANNEE =
  "inline-flex size-11 items-center justify-center rounded-md text-texte-secondaire hover:bg-canevas hover:text-texte focus-visible:outline-2 focus-visible:outline-primaire lg:size-9";

/** Jours fériés d'une année : changement d'année, ajout des fêtes nationales, puis la liste (création, modification, suppression). */
export function GestionJoursFeries({ annee, feries }: { annee: number; feries: JourFerie[] }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(ajouterNationaux, {});
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={textes.annee} className="flex items-center gap-1">
          <Link href={`${CHEMIN_JOURS_FERIES}?annee=${annee - 1}`} aria-label={textes.anneePrecedente} className={LIEN_ANNEE}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Link>
          <span className="min-w-16 text-center text-lg font-semibold tabular-nums text-marine">{annee}</span>
          <Link href={`${CHEMIN_JOURS_FERIES}?annee=${annee + 1}`} aria-label={textes.anneeSuivante} className={LIEN_ANNEE}>
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        </nav>
        <form action={action} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="annee" value={annee} />
          <div role="status" aria-live="polite">
            <MessageErreur message={etat.message} />
            <MessageSucces message={etat.succes?.message} />
          </div>
          <Bouton type="submit" variante="contour" disabled={enCours}>
            {enCours ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Flag className="size-4" aria-hidden="true" />}
            {textes.ajouterNationaux(annee)}
          </Bouton>
        </form>
      </div>
      <GestionListe
        elements={feries}
        colonnes={COLONNES}
        textes={textes}
        icone={CalendarHeart}
        rendreFormulaire={(proprietes) => <FormulaireJourFerie {...proprietes} />}
        actionSupprimer={supprimerJourFerie}
      />
    </div>
  );
}
