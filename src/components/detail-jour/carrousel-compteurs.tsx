"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { cn } from "@/lib/utils";

const textes = TEXTES_DETAIL_JOUR.compteurs;

export type FamilleCarrousel = { cle: string; titre: string };
export type ElementCarrousel = { cle: string; famille: string; contenu: ReactNode };

type Position = { page: number; pages: number; estAuDebut: boolean; estALaFin: boolean };
const POSITION_INITIALE: Position = { page: 1, pages: 1, estAuDebut: true, estALaFin: true };

/** Pas d'un défilement : la largeur visible plus l'espace entre deux cartes. */
function pasDe(piste: HTMLElement): number {
  return Math.max(piste.clientWidth + (Number.parseFloat(getComputedStyle(piste).columnGap) || 0), 1);
}

/** Position du défilement horizontal : page courante, nombre de pages, bords atteints. */
function lirePosition(piste: HTMLElement): Position {
  const pas = pasDe(piste);
  const pages = Math.round((piste.scrollWidth - piste.clientWidth) / pas) + 1;
  return {
    page: Math.min(Math.round(piste.scrollLeft / pas) + 1, pages),
    pages,
    estAuDebut: piste.scrollLeft <= 1,
    estALaFin: piste.scrollWidth - piste.clientWidth - piste.scrollLeft <= 1,
  };
}

function BoutonDefilement({ sens, estDesactive, surClic }: { sens: "precedent" | "suivant"; estDesactive: boolean; surClic: () => void }) {
  const Icone = sens === "precedent" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={surClic}
      disabled={estDesactive}
      aria-label={textes[sens]}
      className="flex size-11 items-center justify-center rounded-md border border-bordure bg-surface text-marine hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface"
    >
      <Icone className="size-5" aria-hidden="true" />
    </button>
  );
}

/** Compteurs en carrousel horizontal (1, 2 ou 3 cartes visibles selon l'écran), filtrables par famille. */
export function CarrouselCompteurs({ familles, elements }: { familles: FamilleCarrousel[]; elements: ElementCarrousel[] }) {
  const piste = useRef<HTMLDivElement>(null);
  const [famille, setFamille] = useState<string | null>(null);
  const [position, setPosition] = useState(POSITION_INITIALE);
  const visibles = famille ? elements.filter((element) => element.famille === famille) : elements;

  const actualiser = useCallback(() => {
    if (piste.current) setPosition(lirePosition(piste.current));
  }, []);

  useEffect(() => {
    const element = piste.current;
    if (!element) return;
    element.scrollLeft = 0;
    actualiser();
    const observateur = new ResizeObserver(actualiser);
    observateur.observe(element);
    return () => observateur.disconnect();
  }, [famille, actualiser]);

  const defiler = (sens: 1 | -1) => {
    const element = piste.current;
    if (!element) return;
    const sansAnimation = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollBy({ left: sens * pasDe(element), behavior: sansAnimation ? "auto" : "smooth" });
  };

  const choixFamille = (cle: string | null, titre: string, nombre: number) => (
    <button
      key={cle ?? "tous"}
      type="button"
      aria-pressed={famille === cle}
      onClick={() => setFamille(cle)}
      className={cn(
        "flex min-h-11 shrink-0 items-center gap-2 rounded-md border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primaire",
        famille === cle ? "border-primaire bg-primaire text-sur-couleur" : "border-bordure bg-surface text-texte hover:bg-ciel",
      )}
    >
      {titre}
      <span className={cn("rounded px-1.5 tabular-nums", famille === cle ? "bg-surface/20" : "bg-canevas text-texte-secondaire")}>{nombre}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div role="group" aria-label={textes.familles} className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {choixFamille(null, textes.tous, elements.length)}
          {familles.map((choix) => choixFamille(choix.cle, choix.titre, elements.filter((element) => element.famille === choix.cle).length))}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2">
          <span className="min-w-14 text-center text-sm font-semibold text-texte-secondaire tabular-nums" aria-live="polite">{textes.page(position.page, position.pages)}</span>
          <BoutonDefilement sens="precedent" estDesactive={position.estAuDebut} surClic={() => defiler(-1)} />
          <BoutonDefilement sens="suivant" estDesactive={position.estALaFin} surClic={() => defiler(1)} />
        </div>
      </div>
      <div
        ref={piste}
        onScroll={actualiser}
        tabIndex={0}
        role="region"
        aria-roledescription={textes.carrousel}
        aria-label={textes.titre}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire motion-reduce:scroll-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {visibles.map((element) => (
          <div key={element.cle} className="shrink-0 basis-full snap-start md:basis-[calc((100%-0.75rem)/2)] xl:basis-[calc((100%-1.5rem)/3)]">
            {element.contenu}
          </div>
        ))}
      </div>
    </div>
  );
}
