"use client";

import { CalendarDays } from "lucide-react";
import { DateDuJour } from "@/components/ui/date-du-jour";
import { HorlogePalettes } from "@/components/ui/horloge-palettes";
import { TEXTES_ESPACE } from "@/lib/textes/espace";

/** Accueil du tableau de bord sur une seule bande : salutation à gauche, horloge et date à droite. */
export function BanniereAccueil({ nom }: { nom: string }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-primaire/15 bg-ciel px-5 py-4 shadow-carte sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-xl font-bold tracking-tight text-marine sm:text-2xl">{TEXTES_ESPACE.bonjour(nom)}</h1>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <p className="flex items-center gap-2 text-base font-medium text-marine">
          <CalendarDays className="size-5 text-primaire" aria-hidden="true" />
          <DateDuJour />
        </p>
        <HorlogePalettes libelle={TEXTES_ESPACE.heureCasablanca} />
      </div>
    </section>
  );
}
