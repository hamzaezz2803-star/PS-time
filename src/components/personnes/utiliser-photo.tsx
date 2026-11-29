"use client";

import { useEffect, useRef, useState } from "react";
import { PHOTO_TAILLE_MAX_OCTETS } from "@/lib/constantes";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import { redimensionnerPhoto } from "./redimensionner-photo";

const { erreurs } = TEXTES_PERSONNES;

/**
 * Choix d'une photo de profil, sans mise en page : aperçu, préparation (recadrée et allégée avant
 * l'envoi), retrait. `champs` contient les champs à placer dans le formulaire (fichier préparé « photo »
 * et demande « retirerPhoto »). `photoActuelle` : adresse versionnée de la photo enregistrée.
 */
export function useChoixPhoto(photoActuelle: string | null) {
  const champEnvoye = useRef<HTMLInputElement>(null);
  const champChoix = useRef<HTMLInputElement>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [estRetiree, setEstRetiree] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreurLocale, setErreurLocale] = useState<string>();

  // Libère l'adresse temporaire de l'aperçu quand il change ou que le champ disparaît.
  useEffect(() => {
    return () => {
      if (apercu) URL.revokeObjectURL(apercu);
    };
  }, [apercu]);

  const choisir = async (fichier: File | undefined) => {
    if (!fichier) return;
    setEnCours(true);
    setErreurLocale(undefined);
    const photo = await redimensionnerPhoto(fichier);
    setEnCours(false);
    if (champChoix.current) champChoix.current.value = "";
    if (!photo) return setErreurLocale(erreurs.photoLecture);
    if (photo.size > PHOTO_TAILLE_MAX_OCTETS) return setErreurLocale(erreurs.photoTaille);
    const transfert = new DataTransfer();
    transfert.items.add(photo);
    if (champEnvoye.current) champEnvoye.current.files = transfert.files;
    setApercu(URL.createObjectURL(photo));
    setEstRetiree(false);
  };

  const retirer = () => {
    if (champEnvoye.current) champEnvoye.current.value = "";
    setApercu(null);
    setEstRetiree(Boolean(photoActuelle));
  };

  const champs = (
    <>
      {/* Choix du fichier (jamais envoyé tel quel), puis fichier préparé et demande de retrait, envoyés. */}
      <input ref={champChoix} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => choisir(e.target.files?.[0])} />
      <input ref={champEnvoye} type="file" name="photo" className="hidden" tabIndex={-1} aria-hidden="true" />
      {estRetiree && <input type="hidden" name="retirerPhoto" value="oui" />}
    </>
  );

  return {
    imageAffichee: apercu ?? (estRetiree ? null : photoActuelle),
    estRetiree,
    enCours,
    erreurLocale,
    ouvrirChoix: () => champChoix.current?.click(),
    retirer,
    annulerRetrait: () => setEstRetiree(false),
    champs,
  };
}
