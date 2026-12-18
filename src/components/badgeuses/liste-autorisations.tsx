"use client";

import { useState, type ReactNode } from "react";
import {
  Building2,
  CalendarDays,
  ChevronDown,
  ScanLine,
  SearchX,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { supprimerAutorisation } from "@/app/(connecte)/appareils/autorisations/actions";
import { SuppressionElement } from "@/components/arbre/suppression-element";
import { ChampRecherche } from "@/components/ui/champ-recherche";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageSucces } from "@/components/ui/message-succes";
import { AUTORISATIONS_VISIBLES_PAR_BADGEUSE } from "@/lib/constantes";
import { formaterJour } from "@/lib/formats";
import { correspondARecherche } from "@/lib/metier/recherche";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";
import { TEXTES_CIBLES } from "@/lib/textes/cibles";
import { TEXTES_LISTE } from "@/lib/textes/liste";
import type { AutorisationBadgeuse, EtatFormulaire } from "@/types";

type Succes = NonNullable<EtatFormulaire["succes"]>;
type Fenetre = { type: "modification" | "suppression"; id: string };
const ICONES = {
  employe: UserRound,
  groupe: UsersRound,
  departement: Building2,
} as const;
/** Unités d'abord, puis groupes, puis employés, chacun par nom. */
const ORDRE_TYPES = { departement: 0, groupe: 1, employe: 2 } as const;

const periode = ({ dateDebut, dateFin }: AutorisationBadgeuse) =>
  TEXTES_CIBLES.periode(
    formaterJour(dateDebut),
    dateFin && formaterJour(dateFin),
  );

/** Regroupe par clé en gardant l'ordre de première apparition. */
function regrouper<T>(
  elements: readonly T[],
  cle: (element: T) => string,
): [string, T[]][] {
  const groupes = new Map<string, T[]>();
  for (const element of elements)
    groupes.set(cle(element), [...(groupes.get(cle(element)) ?? []), element]);
  return [...groupes];
}

/**
 * Autorisations enregistrées, une carte par badgeuse, puis par période : chaque département,
 * groupe ou employé en étiquette (modifier la période, supprimer), sans une ligne par personne.
 */
export function ListeAutorisations({
  autorisations,
  rendreFormulaire,
}: {
  autorisations: AutorisationBadgeuse[];
  rendreFormulaire: (
    element: AutorisationBadgeuse,
    onTermine: (succes: Succes) => void,
    onAnnuler: () => void,
  ) => ReactNode;
}) {
  const [recherche, setRecherche] = useState("");
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const [message, setMessage] = useState<string>();
  const trouvees = autorisations
    .filter((autorisation) =>
      correspondARecherche(
        `${autorisation.badgeuse} ${autorisation.cible}`,
        recherche,
      ),
    )
    .toSorted(
      (a, b) =>
        ORDRE_TYPES[a.typeCible] - ORDRE_TYPES[b.typeCible] ||
        a.cible.localeCompare(b.cible, "fr"),
    );
  const cible = fenetre
    ? autorisations.find(({ id }) => id === fenetre.id)
    : undefined;
  const fermer = () => setFenetre(null);
  const terminer = (succes: Succes) => {
    setMessage(succes.message);
    fermer();
  };

  return (
    <div className="flex flex-col gap-4">
      {!fenetre && <MessageSucces message={message} />}
      <section
        className="overflow-hidden rounded-xl border border-bordure bg-surface shadow-carte"
        aria-labelledby="titre-liste"
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-bordure px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <h2
              id="titre-liste"
              className="text-base font-semibold text-marine"
            >
              {textes.titre}
            </h2>
            <span className="rounded-md bg-fond px-2 py-0.5 text-sm font-medium tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">
              {textes.total(autorisations.length)}
            </span>
          </div>
          {autorisations.length > 0 && (
            <ChampRecherche
              id="recherche-autorisations"
              libelle={textes.rechercherListe}
              valeur={recherche}
              onChange={setRecherche}
              className="w-full sm:w-64"
            />
          )}
        </div>
        {autorisations.length === 0 || trouvees.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-xl bg-ciel text-primaire">
              {autorisations.length === 0 ? (
                <ScanLine className="size-6" aria-hidden="true" />
              ) : (
                <SearchX className="size-6" aria-hidden="true" />
              )}
            </span>
            <p className="text-base font-semibold text-texte">
              {autorisations.length === 0
                ? textes.vide
                : TEXTES_LISTE.aucunResultat(recherche.trim())}
            </p>
          </div>
        ) : (
          // items-start : chaque carte garde sa hauteur, une petite badgeuse ne s'étire pas.
          <div className="grid items-start gap-3 p-3 sm:p-4 xl:grid-cols-2">
            {regrouper(trouvees, ({ badgeuse }) => badgeuse).map(
              ([badgeuse, lignes]) => (
                <CarteBadgeuse
                  key={badgeuse}
                  badgeuse={badgeuse}
                  lignes={lignes}
                  estRecherche={recherche.trim() !== ""}
                  onOuvrir={(type, id) => {
                    setMessage(undefined);
                    setFenetre({ type, id });
                  }}
                />
              ),
            )}
          </div>
        )}
      </section>

      <FenetreModale
        ouverte={fenetre !== null && cible !== undefined}
        onFermer={fermer}
        titre={
          fenetre?.type === "suppression"
            ? textes.titreSuppression
            : cible
              ? textes.titreModification(cible.nom)
              : ""
        }
        libelleFermer={textes.fermer}
      >
        {fenetre?.type === "modification" &&
          cible &&
          rendreFormulaire(cible, terminer, fermer)}
        {fenetre?.type === "suppression" && cible && (
          <SuppressionElement
            id={cible.id}
            nom={cible.nom}
            action={supprimerAutorisation}
            textes={textes}
            onTermine={terminer}
            onAnnuler={fermer}
          />
        )}
      </FenetreModale>
    </div>
  );
}

/**
 * Une badgeuse et ses autorisations par période ; au-delà de AUTORISATIONS_VISIBLES_PAR_BADGEUSE
 * étiquettes, le reste se déplie (tout est montré pendant une recherche).
 */
function CarteBadgeuse({
  badgeuse,
  lignes,
  estRecherche,
  onOuvrir,
}: {
  badgeuse: string;
  lignes: AutorisationBadgeuse[];
  estRecherche: boolean;
  onOuvrir: (type: Fenetre["type"], id: string) => void;
}) {
  const [estDepliee, setEstDepliee] = useState(false);
  const montrerTout =
    estDepliee ||
    estRecherche ||
    lignes.length <= AUTORISATIONS_VISIBLES_PAR_BADGEUSE;
  const visibles = montrerTout
    ? lignes
    : lignes.slice(0, AUTORISATIONS_VISIBLES_PAR_BADGEUSE);
  const cachees = lignes.length - visibles.length;
  return (
    <article className="flex flex-col rounded-lg border border-bordure">
      <h3 className="flex items-center gap-2.5 border-b border-bordure bg-fond/60 px-3 py-2">
        <ScanLine
          className="size-4 shrink-0 text-primaire"
          aria-hidden="true"
        />
        <span className="min-w-0 truncate text-base font-semibold text-texte">
          {badgeuse}
        </span>
        <span className="ms-auto shrink-0 rounded bg-ciel px-1.5 py-0.5 text-xs font-semibold tabular-nums text-primaire">
          {textes.parBadgeuse(lignes.length)}
        </span>
      </h3>
      <div className="flex flex-col gap-2.5 p-3">
        {regrouper(visibles, periode).map(([libellePeriode, memes]) => (
          <div key={libellePeriode} className="flex flex-col gap-1.5">
            <p className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-texte-secondaire">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {libellePeriode}
            </p>
            <ul className="flex flex-wrap gap-1">
              {memes.map((autorisation) => (
                <EtiquetteAutorisation
                  key={autorisation.id}
                  autorisation={autorisation}
                  onOuvrir={(type) => onOuvrir(type, autorisation.id)}
                />
              ))}
            </ul>
          </div>
        ))}
        {(cachees > 0 || (estDepliee && !estRecherche)) && (
          <button
            type="button"
            onClick={() => setEstDepliee(!estDepliee)}
            aria-expanded={estDepliee}
            className="flex min-h-9 items-center gap-1 self-start rounded-md px-2 text-sm font-semibold text-primaire hover:bg-ciel focus-visible:outline-2 focus-visible:outline-primaire"
          >
            <ChevronDown
              className={`size-4 transition-transform duration-150 motion-reduce:transition-none ${estDepliee ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
            {estDepliee ? textes.reduire : textes.voirPlus(cachees)}
          </button>
        )}
      </div>
    </article>
  );
}

/** Une autorisation : sorte (icône, nommée au survol et aux lecteurs d'écran), nom, crayon et corbeille. */
function EtiquetteAutorisation({
  autorisation,
  onOuvrir,
}: {
  autorisation: AutorisationBadgeuse;
  onOuvrir: (type: Fenetre["type"]) => void;
}) {
  const Icone = ICONES[autorisation.typeCible];
  return (
    <li className="flex items-center rounded-md border border-bordure bg-surface text-sm text-texte transition-colors duration-150 hover:border-bordure-champ">
      <button
        type="button"
        onClick={() => onOuvrir("modification")}
        title={`${TEXTES_CIBLES.types[autorisation.typeCible]} · ${textes.modifierUne(autorisation.cible)}`}
        className="flex min-h-11 items-center gap-1.5 rounded-s-md ps-2 pe-1 hover:text-primaire focus-visible:outline-2 focus-visible:outline-primaire md:min-h-7"
      >
        <Icone className="size-3.5 shrink-0 text-primaire" aria-hidden="true" />
        <span className="sr-only">
          {textes.modifierUne(autorisation.cible)},{" "}
          {TEXTES_CIBLES.types[autorisation.typeCible]} :{" "}
        </span>
        <span aria-hidden="true">{autorisation.cible}</span>
      </button>
      <button
        type="button"
        onClick={() => onOuvrir("suppression")}
        aria-label={textes.supprimerUne(autorisation.cible)}
        className="flex min-h-11 w-8 items-center justify-center rounded-e-md text-texte-secondaire hover:bg-erreur/10 hover:text-erreur focus-visible:outline-2 focus-visible:outline-primaire md:min-h-7 md:w-7"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </li>
  );
}
