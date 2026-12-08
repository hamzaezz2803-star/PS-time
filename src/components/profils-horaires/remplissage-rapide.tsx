"use client";

import { useState, type KeyboardEvent } from "react";
import { WandSparkles } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { ChampSaisie } from "@/components/ui/champ-saisie";
import { Etiquette } from "@/components/ui/etiquette";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MARGE_PROFIL_DEFAUT_MINUTES } from "@/lib/constantes";
import { genererPlages, type Plage } from "@/lib/metier/profil-horaire";
import { TEXTES_PROFILS } from "@/lib/textes/profils-horaires";
import { heureDePlage } from "@/lib/validation/profil-horaire";

const textes = TEXTES_PROFILS.rapide;
const CHAMPS = ["debut", "fin", "repasDebut", "repasFin", "marge"] as const;
type Champ = (typeof CHAMPS)[number];

/** Horaire en clair (début, fin, repas, marge) qui remplit toutes les plages ; une fin avant le début est une nuit. */
export function RemplissageRapide({ onRemplir }: { onRemplir: (plages: Plage[]) => void }) {
  const [valeurs, setValeurs] = useState<Record<Champ, string>>({ debut: "08:00", fin: "17:00", repasDebut: "12:00", repasFin: "13:00", marge: String(MARGE_PROFIL_DEFAUT_MINUTES) });
  const [erreur, setErreur] = useState<string>();

  const remplir = () => {
    const sansRepas = valeurs.repasDebut.trim() === "" && valeurs.repasFin.trim() === "";
    const plages = genererPlages({
      debut: heureDePlage(valeurs.debut),
      fin: heureDePlage(valeurs.fin),
      repas: sansRepas ? null : { debut: heureDePlage(valeurs.repasDebut), fin: heureDePlage(valeurs.repasFin) },
      marge: /^\d{1,3}$/.test(valeurs.marge.trim()) ? Number(valeurs.marge) : null,
    });
    setErreur(plages ? undefined : textes.erreur);
    if (plages) onRemplir(plages);
  };

  // Entrée remplit les plages au lieu d'enregistrer tout le formulaire.
  const surTouche = (evenement: KeyboardEvent) => {
    if (evenement.key !== "Enter") return;
    evenement.preventDefault();
    remplir();
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-bordure bg-surface p-4">
      <h4 className="text-sm font-semibold text-marine">{textes.titre}</h4>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end">
        {CHAMPS.map((champ) => (
          <div key={champ} className="flex flex-col gap-1.5">
            <Etiquette htmlFor={`rapide-${champ}`}>{textes.champs[champ]}</Etiquette>
            <ChampSaisie
              id={`rapide-${champ}`}
              value={valeurs[champ]}
              onChange={(evenement) => setValeurs((actuelles) => ({ ...actuelles, [champ]: evenement.target.value }))}
              onKeyDown={surTouche}
              inputMode="numeric"
              maxLength={5}
              autoComplete="off"
              className="tabular-nums"
            />
          </div>
        ))}
        <Bouton variante="contour" onClick={remplir} className="col-span-2 sm:col-span-1">
          <WandSparkles className="size-4" aria-hidden="true" />
          {textes.bouton}
        </Bouton>
      </div>
      <MessageErreur message={erreur} />
    </div>
  );
}
