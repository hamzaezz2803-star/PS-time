"use client";

import { useState, useTransition, type FormEvent } from "react";
import { TriangleAlert } from "lucide-react";
import { modifierAdresse } from "@/app/(connecte)/appareils/actions";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { BadgeuseConnue } from "@/types";

const { connues, messages } = TEXTES_APPAREILS;
const textes = connues.adresse;

/** Nouvelle adresse IP d'une badgeuse ; tous les contrôles sont faits par le serveur. */
export function FormulaireAdresseIp({ badgeuse, onTermine, onAnnuler }: { badgeuse: BadgeuseConnue; onTermine: (message: string) => void; onAnnuler: () => void }) {
  const [adresse, setAdresse] = useState(badgeuse.adresse);
  const [erreur, setErreur] = useState<string>();
  const [enCours, demarrer] = useTransition();

  const envoyer = (evenement: FormEvent) => {
    evenement.preventDefault();
    demarrer(async () => {
      try {
        const resultat = await modifierAdresse(badgeuse.id, adresse);
        if (resultat.succes) onTermine(resultat.succes.message);
        else setErreur(resultat.message);
      } catch {
        setErreur(messages.echec);
      }
    });
  };

  return (
    <form onSubmit={envoyer} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="grid flex-1 gap-5 overflow-y-auto px-5 py-5 sm:grid-cols-2 sm:px-6">
        <dl className="flex flex-col gap-2">
          <dt className="text-base font-semibold text-texte">{textes.actuelle}</dt>
          <dd className="flex min-h-11 items-center font-mono text-base tabular-nums text-texte">{badgeuse.adresse}</dd>
        </dl>
        <ChampFormulaire
          nom="nouvelle-adresse"
          libelle={textes.nouvelle}
          value={adresse}
          onChange={(evenement) => setAdresse(evenement.target.value)}
          inputMode="decimal"
          autoComplete="off"
          maxLength={15}
          required
          erreur={erreur}
          className="font-mono tabular-nums"
          data-focus-initial
        />
        <p className="flex items-start gap-2 rounded-md bg-attention/5 p-3 text-sm text-attention ring-1 ring-inset ring-attention/25 sm:col-span-2">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {textes.avertissement}
        </p>
      </div>
      <PiedFormulaire enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enCours} libelleAnnuler={connues.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
