"use client";

import { useState } from "react";
import { ChampDate } from "@/components/ui/champ-date";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_CIBLES as textes } from "@/lib/textes/cibles";

/** Date début (aujourd'hui par défaut) et date fin facultative, champs `dateDebut` et `dateFin`. */
export function PeriodeCible({ initiale, erreurs }: { initiale?: { dateDebut: string; dateFin: string | null }; erreurs?: Partial<Record<string, string>> }) {
  const [aujourdhui] = useState(() => jourDansFuseau(new Date(), FUSEAU_HORAIRE));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <ChampDate nom="dateDebut" libelle={textes.dateDebut} defaultValue={initiale?.dateDebut ?? aujourdhui} required erreur={erreurs?.dateDebut} />
      <ChampDate nom="dateFin" libelle={textes.dateFin} defaultValue={initiale?.dateFin ?? ""} erreur={erreurs?.dateFin} />
    </div>
  );
}
