"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Eraser, Hand, RotateCcw, Smartphone } from "lucide-react";
import { MoyenPointageBadgeuse } from "@/components/detail-jour/moyen-pointage";
import { CHEMIN_DETAIL_JOUR } from "@/lib/constantes";
import type { DernierPointage } from "@/lib/donnees/pointages";
import { formaterHeure, initiales } from "@/lib/formats";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { TEXTES_EXCEPTIONS } from "@/lib/textes/exceptions";
import { TEXTES_PRESENCE } from "@/lib/textes/presence";
import { cn } from "@/lib/utils";
import { lireVidage, noterVidage, suivreVidage } from "./vidage-derniers";

const textes = TEXTES_PRESENCE.statistiques.graphiques.derniers;
const etats: Record<string, string> = TEXTES_EXCEPTIONS.pointages.etats;
const { manuel, distance } = TEXTES_DETAIL_JOUR.pointages;
const origines: Record<string, string> = { manuel, distance };
const ICONES_ORIGINE = { manuel: Hand, distance: Smartphone } as const;
const CLASSES_LIGNE = "flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5";

/**
 * Derniers pointages du jour, du plus récent au plus ancien, dans une zone défilable ; lien vers le
 * Détail jour si la page est accordée. « Vider » masque ceux déjà là, sur ce navigateur seulement :
 * aucun pointage n'est supprimé.
 */
export function DerniersPointages({ lignes, jour, avecLien }: { lignes: DernierPointage[]; jour: string; avecLien: boolean }) {
  const videJusqua = useSyncExternalStore(suivreVidage, lireVidage, () => 0);
  const visibles = lignes.filter((ligne) => ligne.creeLe.getTime() > videJusqua);
  const estVidee = visibles.length < lignes.length;
  return (
    <section aria-labelledby="titre-derniers" className="flex flex-col gap-3">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h3 id="titre-derniers" className="text-base font-semibold text-marine">{textes.titre}</h3>
        <span className="flex gap-1">
          {estVidee && <BoutonListe libelle={textes.toutAfficher} Icone={RotateCcw} onClick={() => noterVidage(0)} />}
          {visibles.length > 0 && <BoutonListe libelle={textes.vider} Icone={Eraser} onClick={() => noterVidage(Math.max(...lignes.map(({ creeLe }) => creeLe.getTime())))} />}
        </span>
      </div>
      {visibles.length === 0 ? (
        <p className="rounded-lg bg-fond px-3 py-4 text-sm text-texte-secondaire">{estVidee ? textes.videe : textes.vide}</p>
      ) : (
        // Défilable aussi au clavier.
        <ol tabIndex={0} aria-labelledby="titre-derniers" className="flex max-h-[26rem] flex-col overflow-y-auto overscroll-contain pe-1 focus-visible:outline-2 focus-visible:outline-primaire">
          {visibles.map((ligne) => (
            <li key={ligne.id} className="border-t border-bordure first:border-t-0">
              {avecLien ? (
                <Link href={`${CHEMIN_DETAIL_JOUR}?employe=${ligne.employeId}&date=${jour}`} className={cn(CLASSES_LIGNE, "transition-colors duration-150 hover:bg-fond focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaire")}>
                  <ContenuLigne ligne={ligne} />
                </Link>
              ) : (
                <div className={CLASSES_LIGNE}>
                  <ContenuLigne ligne={ligne} />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function BoutonListe({ libelle, Icone, onClick }: { libelle: string; Icone: typeof Eraser; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-primaire transition-colors duration-150 hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9">
      <Icone className="size-4" aria-hidden="true" />
      {libelle}
    </button>
  );
}

function ContenuLigne({ ligne }: { ligne: DernierPointage }) {
  const nom = `${ligne.prenom} ${ligne.nom}`;
  const Icone = ICONES_ORIGINE[ligne.source as keyof typeof ICONES_ORIGINE] ?? Hand;
  return (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-ciel text-sm font-semibold text-marine" aria-hidden="true">{initiales(nom)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-texte">{nom}</span>
        <span className="block truncate text-sm text-texte-secondaire">{etats[ligne.etat] ?? ligne.etat}</span>
        {ligne.source === "badgeuse" ? (
          <MoyenPointageBadgeuse moyen={ligne.moyen} />
        ) : (
          <span className="flex items-center gap-1 text-sm text-texte-secondaire">
            <Icone className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{origines[ligne.source] ?? ligne.source}</span>
          </span>
        )}
      </span>
      <time dateTime={ligne.horodatage.toISOString()} className="shrink-0 text-sm font-semibold tabular-nums text-marine">{formaterHeure(ligne.horodatage)}</time>
    </>
  );
}
