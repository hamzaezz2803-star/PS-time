"use client";

import { useState, type ReactNode } from "react";
import { Building2, Pencil, ScanLine, SearchX, Trash2, UserRound, UsersRound } from "lucide-react";
import { supprimerAutorisation } from "@/app/(connecte)/appareils/autorisations/actions";
import { SuppressionElement } from "@/components/arbre/suppression-element";
import { ChampRecherche } from "@/components/ui/champ-recherche";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageSucces } from "@/components/ui/message-succes";
import { formaterJour } from "@/lib/formats";
import { correspondARecherche } from "@/lib/metier/recherche";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";
import { TEXTES_CIBLES } from "@/lib/textes/cibles";
import { TEXTES_LISTE } from "@/lib/textes/liste";
import type { AutorisationBadgeuse, EtatFormulaire } from "@/types";

type Succes = NonNullable<EtatFormulaire["succes"]>;
type Fenetre = { type: "modification" | "suppression"; id: string };
const ICONES = { employe: UserRound, groupe: UsersRound, departement: Building2 } as const;
/** Unités d'abord, puis groupes, puis employés, chacun par nom. */
const ORDRE_TYPES = { departement: 0, groupe: 1, employe: 2 } as const;

const periode = ({ dateDebut, dateFin }: AutorisationBadgeuse) => TEXTES_CIBLES.periode(formaterJour(dateDebut), dateFin && formaterJour(dateFin));

/** Regroupe par clé en gardant l'ordre de première apparition. */
function regrouper<T>(elements: readonly T[], cle: (element: T) => string): [string, T[]][] {
  const groupes = new Map<string, T[]>();
  for (const element of elements) groupes.set(cle(element), [...(groupes.get(cle(element)) ?? []), element]);
  return [...groupes];
}

/**
 * Autorisations enregistrées, une carte par badgeuse, puis par période : chaque département,
 * groupe ou employé en étiquette (modifier la période, supprimer), sans une ligne par personne.
 */
export function ListeAutorisations({ autorisations, rendreFormulaire }: {
  autorisations: AutorisationBadgeuse[];
  rendreFormulaire: (element: AutorisationBadgeuse, onTermine: (succes: Succes) => void, onAnnuler: () => void) => ReactNode;
}) {
  const [recherche, setRecherche] = useState("");
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const [message, setMessage] = useState<string>();
  const trouvees = autorisations
    .filter((autorisation) => correspondARecherche(`${autorisation.badgeuse} ${autorisation.cible}`, recherche))
    .toSorted((a, b) => ORDRE_TYPES[a.typeCible] - ORDRE_TYPES[b.typeCible] || a.cible.localeCompare(b.cible, "fr"));
  const cible = fenetre ? autorisations.find(({ id }) => id === fenetre.id) : undefined;
  const fermer = () => setFenetre(null);
  const terminer = (succes: Succes) => {
    setMessage(succes.message);
    fermer();
  };

  return (
    <div className="flex flex-col gap-4">
      {!fenetre && <MessageSucces message={message} />}
      <section className="overflow-hidden rounded-xl border border-bordure bg-surface shadow-carte" aria-labelledby="titre-liste">
        <div className="flex flex-wrap items-center gap-3 border-b border-bordure px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <h2 id="titre-liste" className="text-base font-semibold text-marine">{textes.titre}</h2>
            <span className="rounded-md bg-fond px-2 py-0.5 text-sm font-medium tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">{textes.total(autorisations.length)}</span>
          </div>
          {autorisations.length > 0 && <ChampRecherche id="recherche-autorisations" libelle={textes.rechercherListe} valeur={recherche} onChange={setRecherche} className="w-full sm:w-64" />}
        </div>
        {autorisations.length === 0 || trouvees.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-xl bg-ciel text-primaire">
              {autorisations.length === 0 ? <ScanLine className="size-6" aria-hidden="true" /> : <SearchX className="size-6" aria-hidden="true" />}
            </span>
            <p className="text-base font-semibold text-texte">{autorisations.length === 0 ? textes.vide : TEXTES_LISTE.aucunResultat(recherche.trim())}</p>
          </div>
        ) : (
          <div className="grid gap-3 p-3 sm:p-4 xl:grid-cols-2">
            {regrouper(trouvees, ({ badgeuse }) => badgeuse).map(([badgeuse, lignes]) => (
              <article key={badgeuse} className="flex flex-col gap-3 rounded-lg border border-bordure p-3">
                <h3 className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-md bg-ciel text-primaire" aria-hidden="true"><ScanLine className="size-4" /></span>
                  <span className="text-base font-semibold text-texte">{badgeuse}</span>
                  <span className="text-sm tabular-nums text-texte-secondaire">{textes.parBadgeuse(lignes.length)}</span>
                </h3>
                {regrouper(lignes, periode).map(([libellePeriode, memes]) => (
                  <div key={libellePeriode} className="flex flex-col gap-1.5">
                    <p className="text-sm font-medium tabular-nums text-texte-secondaire">{libellePeriode}</p>
                    <ul className="flex flex-wrap gap-1.5">
                      {memes.map((autorisation) => (
                        <EtiquetteAutorisation key={autorisation.id} autorisation={autorisation} onOuvrir={(type) => { setMessage(undefined); setFenetre({ type, id: autorisation.id }); }} />
                      ))}
                    </ul>
                  </div>
                ))}
              </article>
            ))}
          </div>
        )}
      </section>

      <FenetreModale ouverte={fenetre !== null && cible !== undefined} onFermer={fermer} titre={fenetre?.type === "suppression" ? textes.titreSuppression : cible ? textes.titreModification(cible.nom) : ""} libelleFermer={textes.fermer}>
        {fenetre?.type === "modification" && cible && rendreFormulaire(cible, terminer, fermer)}
        {fenetre?.type === "suppression" && cible && <SuppressionElement id={cible.id} nom={cible.nom} action={supprimerAutorisation} textes={textes} onTermine={terminer} onAnnuler={fermer} />}
      </FenetreModale>
    </div>
  );
}

/** Une autorisation : sorte (icône, nommée au survol et aux lecteurs d'écran), nom, crayon et corbeille. */
function EtiquetteAutorisation({ autorisation, onOuvrir }: { autorisation: AutorisationBadgeuse; onOuvrir: (type: Fenetre["type"]) => void }) {
  const Icone = ICONES[autorisation.typeCible];
  const bouton = "flex size-7 items-center justify-center rounded text-texte-secondaire focus-visible:outline-2 focus-visible:outline-primaire";
  return (
    <li className="flex items-center gap-1.5 rounded-md border border-bordure bg-fond py-0.5 ps-2 text-sm text-texte">
      <Icone className="size-3.5 shrink-0 text-primaire" aria-hidden="true" />
      <span title={TEXTES_CIBLES.types[autorisation.typeCible]}>
        <span className="sr-only">{TEXTES_CIBLES.types[autorisation.typeCible]} : </span>
        {autorisation.cible}
      </span>
      <button type="button" onClick={() => onOuvrir("modification")} aria-label={textes.modifierUne(autorisation.cible)} className={`${bouton} hover:bg-ciel hover:text-primaire`}>
        <Pencil className="size-3.5" aria-hidden="true" />
      </button>
      <button type="button" onClick={() => onOuvrir("suppression")} aria-label={textes.supprimerUne(autorisation.cible)} className={`${bouton} hover:bg-erreur/10 hover:text-erreur`}>
        <Trash2 className="size-3.5" aria-hidden="true" />
      </button>
    </li>
  );
}
