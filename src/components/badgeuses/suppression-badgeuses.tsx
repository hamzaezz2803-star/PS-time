"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { supprimerBadgeuses } from "@/app/(connecte)/appareils/actions";
import { Bouton } from "@/components/ui/bouton";
import { MessageErreur } from "@/components/ui/message-erreur";
import { PiedFenetre } from "@/components/ui/pied-fenetre";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";

const { connues, messages } = TEXTES_APPAREILS;
const textes = connues.suppression;

/** Confirmation de suppression d'une ou plusieurs badgeuses. */
export function SuppressionBadgeuses({ ids, onTermine, onAnnuler }: { ids: readonly string[]; onTermine: (message: string) => void; onAnnuler: () => void }) {
  const [erreur, setErreur] = useState<string>();
  const [enCours, demarrer] = useTransition();

  const confirmer = () =>
    demarrer(async () => {
      try {
        const resultat = await supprimerBadgeuses(ids);
        if (resultat.succes) onTermine(resultat.succes.message);
        else setErreur(resultat.message);
      } catch {
        setErreur(messages.echec);
      }
    });

  return (
    <>
      <div className="flex flex-col gap-2 px-5 py-6 sm:px-6">
        <p className="text-base font-semibold text-texte">{textes.question(ids.length)}</p>
        <p className="text-base text-texte-secondaire">{textes.consequence}</p>
        <MessageErreur message={erreur} />
      </div>
      <PiedFenetre>
        <Bouton variante="contour" onClick={confirmer} disabled={enCours} className="border-erreur text-erreur hover:bg-erreur/5">
          {enCours ? <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Trash2 className="size-5" aria-hidden="true" />}
          {textes.confirmer}
        </Bouton>
        <Bouton variante="fantome" onClick={onAnnuler} data-focus-initial>
          {connues.annuler}
        </Bouton>
      </PiedFenetre>
    </>
  );
}
