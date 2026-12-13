"use client";

import { useState, useTransition, type FormEvent } from "react";
import type { EtatFormulaire } from "@/types";

type Succes = NonNullable<EtatFormulaire["succes"]>;

/**
 * Envoi d'un formulaire sans le vider : React remettrait à zéro les champs d'un `<form action>`
 * après chaque réponse, même en erreur. `echec` : message si le serveur ne répond pas.
 */
export function useEnvoi(enregistrer: (etat: EtatFormulaire, formulaire: FormData) => Promise<EtatFormulaire>, onTermine: (succes: Succes) => void, echec: string) {
  const [etat, setEtat] = useState<EtatFormulaire>({});
  const [enCours, demarrer] = useTransition();
  const envoyer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const formulaire = new FormData(evenement.currentTarget);
    demarrer(async () => {
      try {
        const resultat = await enregistrer({}, formulaire);
        setEtat(resultat);
        if (resultat.succes) onTermine(resultat.succes);
      } catch {
        setEtat({ message: echec });
      }
    });
  };
  return { etat, envoyer, enCours };
}
