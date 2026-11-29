"use client";

import { Camera, LoaderCircle, Trash2, Undo2, UserRound } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { MessageErreur } from "@/components/ui/message-erreur";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import { useChoixPhoto } from "./utiliser-photo";

const { photo: textes } = TEXTES_PERSONNES;

/** Photo de profil dans le formulaire d'un employé : aperçu, choix et retrait (logique dans useChoixPhoto). */
export function ChampPhoto({ photoActuelle, erreur }: { photoActuelle: string | null; erreur?: string }) {
  const photo = useChoixPhoto(photoActuelle);
  const { imageAffichee, enCours, estRetiree } = photo;

  return (
    <div className="flex items-center gap-4 rounded-xl border border-bordure bg-fond/60 p-4">
      <span className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface text-texte-secondaire ring-1 ring-bordure">
        {imageAffichee ? (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) ou route protégée : pas d'optimisation possible.
          <img src={imageAffichee} alt={textes.libelle} className="size-full object-cover" />
        ) : (
          <UserRound className="size-9" aria-hidden="true" />
        )}
        {enCours && (
          <span className="absolute inset-0 flex items-center justify-center bg-surface/80">
            <LoaderCircle className="size-6 animate-spin text-primaire motion-reduce:animate-none" aria-hidden="true" />
          </span>
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <p className="text-sm font-medium text-texte">{textes.libelle}</p>
          {(enCours || estRetiree) && (
            <p id="etat-photo" className="text-sm text-texte-secondaire">{enCours ? textes.traitement : textes.retiree}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Bouton variante="contour" onClick={photo.ouvrirChoix} disabled={enCours} aria-describedby={enCours || estRetiree ? "etat-photo" : undefined}>
            <Camera className="size-4" aria-hidden="true" />
            {imageAffichee ? textes.changer : textes.choisir}
          </Bouton>
          {imageAffichee && (
            <Bouton variante="fantome" onClick={photo.retirer} disabled={enCours}>
              <Trash2 className="size-4" aria-hidden="true" />
              {textes.retirer}
            </Bouton>
          )}
          {estRetiree && (
            <Bouton variante="fantome" onClick={photo.annulerRetrait}>
              <Undo2 className="size-4" aria-hidden="true" />
              {textes.annulerRetrait}
            </Bouton>
          )}
        </div>
        <div role="alert" aria-live="polite">
          <MessageErreur message={photo.erreurLocale ?? erreur} />
        </div>
      </div>
      {photo.champs}
    </div>
  );
}
