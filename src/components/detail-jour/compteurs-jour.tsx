import Link from "next/link";
import { CircleAlert, Gauge } from "lucide-react";
import { CHEMIN_COMPTEURS, FAMILLES_COMPTEUR } from "@/lib/constantes";
import { formaterJour, formaterJourEnDeux } from "@/lib/formats";
import { formaterValeur, nomCourt } from "@/lib/metier/compteurs/format";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { cn } from "@/lib/utils";
import type { Compteur, DetailJour, NombreAffiche, ValeurAffichee } from "@/types";
import { Carte } from "./cartes-jour";
import { CarrouselCompteurs, type ElementCarrousel, type FamilleCarrousel } from "./carrousel-compteurs";

const PERSONNALISES = "personnalises";

const textes = TEXTES_DETAIL_JOUR.compteurs;
/** Une valeur (V ou C) : nom court, libellé, nombre ou « Non calculable » (raison au survol et pour les lecteurs d'écran). */
function Case({ compteur, sorte, nombre, pied, estCumul }: { compteur: Compteur; sorte: "V" | "C"; nombre: NombreAffiche; pied?: { court: string; complet: string }; estCumul?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5 px-4 py-4", estCumul && "bg-ciel/50")}>
      <p className="flex items-center gap-2 text-sm text-texte-secondaire">
        <span className={cn("rounded px-1.5 py-0.5 font-mono text-sm font-semibold", estCumul ? "bg-primaire text-sur-couleur" : "bg-canevas text-marine")}>{nomCourt(compteur.nomCourt, sorte)}</span>
        {estCumul ? textes.cumul : textes.jour}
      </p>
      {nombre.valeur !== null ? (
        <p className={cn("text-2xl font-semibold tabular-nums", estCumul ? "text-marine" : "text-texte")}>{formaterValeur(nombre.valeur, compteur.unite)}</p>
      ) : nombre.estNonApplique ? (
        <p className="text-base font-medium text-texte-secondaire">{nombre.message}</p>
      ) : (
        <p className="flex items-center gap-1.5 text-base font-semibold text-attention" title={nombre.message ?? undefined}>
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {textes.nonCalculable}
          {nombre.message && <span className="sr-only">: {nombre.message}</span>}
        </p>
      )}
      {pied && <p className="truncate text-sm text-texte-secondaire" title={pied.complet}>{pied.court}</p>}
    </div>
  );
}

/** Carte d'un compteur : la variable du jour (V) et le cumul (C) côte à côte. */
function CarteCompteur({ compteur, valeur }: { compteur: Compteur; valeur: ValeurAffichee }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-lg border border-bordure bg-surface shadow-carte">
      <h4 className="truncate border-b border-bordure px-4 py-3 text-base font-semibold text-texte" title={compteur.nom}>{compteur.nom}</h4>
      <div className="grid flex-1 grid-cols-2 divide-x divide-bordure">
        <Case compteur={compteur} sorte="V" nombre={valeur.variation} />
        <Case compteur={compteur} sorte="C" nombre={valeur.cumul} pied={valeur.debutCumul ? { court: textes.depuis(formaterJourEnDeux(valeur.debutCumul).date), complet: textes.depuis(formaterJour(valeur.debutCumul)) } : undefined} estCumul />
      </div>
    </article>
  );
}

/** Familles présentes (ordre de Gestor, ceux du client à la fin) et cartes dans l'ordre des noms courts. */
function preparer(detail: DetailJour): { familles: FamilleCarrousel[]; elements: ElementCarrousel[] } {
  const elements: ElementCarrousel[] = [];
  for (const valeur of detail.valeurs) {
    const compteur = detail.compteurs.find((element) => element.id === valeur.idCompteur);
    if (!compteur) continue;
    elements.push({ cle: compteur.id, famille: compteur.pack?.famille ?? PERSONNALISES, contenu: <CarteCompteur compteur={compteur} valeur={valeur} /> });
  }
  const familles = [
    ...FAMILLES_COMPTEUR.map((famille) => ({ cle: famille, titre: TEXTES_COMPTEURS.standard.familles[famille] })),
    { cle: PERSONNALISES, titre: textes.personnalises },
  ].filter((famille) => elements.some((element) => element.famille === famille.cle));
  return { familles, elements };
}

/** Compteurs actifs du jour affiché, en carrousel : pour chacun, la variable du jour (V) et le cumul (C). */
export function CompteursJour({ detail }: { detail: DetailJour }) {
  return (
    <Carte titre={textes.titre} Icone={Gauge} action={<Link href={CHEMIN_COMPTEURS} className="rounded-md px-2 py-1 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire">{textes.lienGestion}</Link>}>
      {detail.compteurs.length === 0 ? (
        <div className="flex flex-col gap-1">
          <p className="text-base text-texte">{textes.aucun}</p>
          <p className="text-sm text-texte-secondaire">{textes.aucunAction}</p>
        </div>
      ) : (
        <CarrouselCompteurs {...preparer(detail)} />
      )}
    </Carte>
  );
}
