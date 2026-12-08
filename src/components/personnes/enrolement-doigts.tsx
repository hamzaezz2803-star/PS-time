"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { enregistrerDoigt, lireEnrolementsEmploye, relireBadgeuse } from "@/app/(connecte)/personnel/personnes/actions-empreintes";
import { MessageErreur } from "@/components/ui/message-erreur";
import { ACTUALISATION_ENVOI_BADGEUSE_MS, type Doigt } from "@/lib/constantes";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import type { EnrolementsEmploye, Resultat } from "@/types";
import { BadgeuseEmploye } from "./badgeuse-employe";

const textes = TEXTES_PERSONNES.acces.enrolement;

/** Badge et doigts de l'employé sur chaque badgeuse autorisée, relus tant que la fiche est ouverte. */
export function EnrolementDoigts({ employeId, doigts }: { employeId: string; doigts: readonly Doigt[] }) {
  const [etat, setEtat] = useState<EnrolementsEmploye | null>(null);
  const [erreur, setErreur] = useState<string>();
  const [enCours, demarrer] = useTransition();

  const actualiser = useCallback(async () => {
    const resultat = await lireEnrolementsEmploye(employeId);
    if (resultat.ok) setEtat(resultat.donnees);
    else setErreur(resultat.erreur);
  }, [employeId]);

  useEffect(() => {
    let estActif = true;
    const lire = async () => {
      if (estActif && document.visibilityState === "visible") await actualiser();
    };
    void lire();
    const minuterie = setInterval(lire, ACTUALISATION_ENVOI_BADGEUSE_MS);
    return () => {
      estActif = false;
      clearInterval(minuterie);
    };
  }, [actualiser]);

  const lancer = (action: () => Promise<Resultat<unknown>>) =>
    demarrer(async () => {
      const resultat = await action();
      setErreur(resultat.ok ? undefined : resultat.erreur);
      await actualiser();
    });

  if (!etat) return erreur ? <MessageErreur message={erreur} /> : <LoaderCircle className="size-5 animate-spin text-primaire motion-reduce:animate-none" aria-label={textes.chargement} />;
  if (etat.badgeuses.length === 0) return <p className="text-sm text-texte-secondaire">{textes.aucuneBadgeuse}</p>;

  return (
    <div className="flex flex-col gap-3">
      {etat.badgeuses.map((badgeuse) => (
        <BadgeuseEmploye key={badgeuse.id} badgeuse={badgeuse} choisis={doigts} demandes={etat.doigts} estOccupe={enCours} onEnregistrer={(doigt) => lancer(() => enregistrerDoigt(employeId, badgeuse.id, doigt))} onRelire={() => lancer(() => relireBadgeuse(badgeuse.id))} />
      ))}
      <MessageErreur message={erreur} />
    </div>
  );
}
