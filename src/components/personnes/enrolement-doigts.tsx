"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { CircleCheck, Clock, Fingerprint, LoaderCircle, TriangleAlert } from "lucide-react";
import { enregistrerDoigt, lireEnrolementsEmploye } from "@/app/(connecte)/personnel/personnes/actions-empreintes";
import { Bouton } from "@/components/ui/bouton";
import { MessageErreur } from "@/components/ui/message-erreur";
import { Pastille } from "@/components/ui/pastille";
import { ACTUALISATION_ENVOI_BADGEUSE_MS, type Doigt } from "@/lib/constantes";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import type { EnrolementsEmploye, StatutEnrolement } from "@/types";
import { nomDoigt } from "./nom-doigt";

const textes = TEXTES_PERSONNES.acces.enrolement;

const PASTILLES = {
  en_attente: { ton: "info", Icone: Clock },
  sur_badgeuse: { ton: "attention", Icone: Fingerprint },
  reussi: { ton: "succes", Icone: CircleCheck },
  echec: { ton: "erreur", Icone: TriangleAlert },
} as const satisfies Record<StatutEnrolement, { ton: string; Icone: unknown }>;

/** Doigts choisis de l'employé : état sur chaque badgeuse et bouton qui ouvre l'enregistrement sur l'appareil. */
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

  const lancer = (badgeuseId: string, doigt: Doigt) =>
    demarrer(async () => {
      const resultat = await enregistrerDoigt(employeId, badgeuseId, doigt);
      setErreur(resultat.ok ? undefined : resultat.erreur);
      await actualiser();
    });

  if (doigts.length === 0) return <p className="text-sm text-texte-secondaire">{textes.aucunDoigt}</p>;
  if (!etat) return erreur ? <MessageErreur message={erreur} /> : <LoaderCircle className="size-5 animate-spin text-primaire motion-reduce:animate-none" aria-label={textes.chargement} />;
  if (etat.badgeuses.length === 0) return <p className="text-sm text-texte-secondaire">{textes.aucuneBadgeuse}</p>;

  return (
    <div className="flex flex-col gap-3">
      {etat.badgeuses.map((badgeuse) => (
        <section key={badgeuse.id} aria-label={badgeuse.nom} className="flex flex-col gap-2 rounded-lg border border-bordure p-3">
          <p className="text-sm font-semibold text-texte">
            {badgeuse.nom}
            {!badgeuse.estEnLigne && <span className="font-normal text-texte-secondaire"> · {textes.horsLigneCourt}</span>}
          </p>
          <ul className="flex flex-col divide-y divide-bordure" aria-live="polite">
            {doigts.map((doigt) => {
              const statut = etat.doigts.find((ligne) => ligne.badgeuseId === badgeuse.id && ligne.doigt === doigt)?.statut;
              return (
                <li key={doigt} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-base text-texte">{nomDoigt(doigt)}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    {statut && (
                      <Pastille ton={PASTILLES[statut].ton} Icone={PASTILLES[statut].Icone}>
                        {textes.statuts[statut]}
                      </Pastille>
                    )}
                    <Bouton variante="contour" onClick={() => lancer(badgeuse.id, doigt)} disabled={enCours || !badgeuse.estEnLigne || statut === "en_attente" || statut === "sur_badgeuse"}>
                      <Fingerprint className="size-4" aria-hidden="true" />
                      {statut === "reussi" ? textes.refaire : textes.enregistrer}
                    </Bouton>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <MessageErreur message={erreur} />
    </div>
  );
}
