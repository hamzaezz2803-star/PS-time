/**
 * Couleurs du planning (d'après « Couleur des codes par défaut » du guide administrateur de
 * Gestor) : chaque événement et chaque profil horaire peut recevoir une couleur de fond et une
 * couleur de texte libres (`#rrggbb`), et chaque catégorie (absence, présence, travail, repos)
 * une couleur par défaut. Sans choix, la couleur d'origine selon le type (palette du thème).
 * Fonctions pures, testées dans couleurs-planning.test.ts.
 */
import { CATEGORIES_COULEUR_PLANNING, COULEURS_REGLE, CONTRASTE_MIN_TEXTE, type CategorieCouleurPlanning, type CouleurRegle } from "../constantes.ts";
import { contraste, FORMAT_COULEUR } from "./couleurs.ts";
import type { EvenementResume } from "./resume-jour.ts";

/** Couleur d'une case : fond et texte, toujours lisibles ensemble. */
export type CouleurCase = { fond: string; texte: string };

/** Couleur saisie pour un code ou une catégorie : chaque partie peut rester vide. */
export type CouleurSaisie = { fond: string | null; texte: string | null };

/** Sans couleur choisie : la couleur d'origine (palette du thème), un jour de travail ou un jour sans affectation. */
export type TeinteFixe = CouleurRegle | "travail" | "sans_planning";

export type TeinteCase = TeinteFixe | CouleurCase;

/** Couleur saisie pour un code, avec son libellé (repris dans la légende). */
export type CouleurDuCode = CouleurSaisie & { nom: string };

/** Couleurs choisies, par code d'événement et de profil horaire, et par catégorie. */
export type CouleursPlanning = {
  evenements: ReadonlyMap<string, CouleurDuCode>;
  profils: ReadonlyMap<string, CouleurDuCode>;
  defauts: Readonly<Record<CategorieCouleurPlanning, CouleurSaisie>>;
};

export const SANS_COULEUR: CouleurSaisie = { fond: null, texte: null };

export const AUCUNE_COULEUR_CHOISIE: CouleursPlanning = {
  evenements: new Map(),
  profils: new Map(),
  defauts: { absence: SANS_COULEUR, presence: SANS_COULEUR, travail: SANS_COULEUR, repos: SANS_COULEUR },
};

/** Couleurs d'origine selon le type, quand aucune n'est choisie. */
export const TEINTES_PAR_DEFAUT = { absence: "orange", presence: "turquoise", repos: "vert" } as const satisfies Record<string, CouleurRegle>;

/** Teinte d'origine de chaque catégorie (aperçus de l'écran Apparence). */
export const TEINTES_DES_CATEGORIES: Record<CategorieCouleurPlanning, TeinteFixe> = { ...TEINTES_PAR_DEFAUT, travail: "travail" };

export const estCouleurRegle = (valeur: string): valeur is CouleurRegle => (COULEURS_REGLE as readonly string[]).includes(valeur);

export const estCouleurLibre = (teinte: TeinteCase): teinte is CouleurCase => typeof teinte === "object";

const TEXTE_FONCE = "#0f1b33";
const TEXTE_CLAIR = "#ffffff";

/** Texte le plus lisible sur un fond : foncé ou blanc. */
export const texteLisible = (fond: string): string => (contraste(fond, TEXTE_FONCE) >= contraste(fond, TEXTE_CLAIR) ? TEXTE_FONCE : TEXTE_CLAIR);

export const estLisible = (fond: string, texte: string): boolean => contraste(fond, texte) >= CONTRASTE_MIN_TEXTE;

/**
 * Couleur retenue pour un code : son fond, sinon celui de sa catégorie (null : couleur
 * d'origine). Son texte, sinon celui de la catégorie quand le fond en vient aussi ; un texte
 * absent ou illisible sur ce fond est remplacé par le plus lisible.
 */
export function resoudreCouleur(duCode: CouleurSaisie | undefined, defaut: CouleurSaisie): CouleurCase | null {
  const fond = duCode?.fond ?? defaut.fond;
  if (!fond) return null;
  const texte = duCode?.texte ?? (duCode?.fond ? null : defaut.texte);
  return { fond, texte: texte && estLisible(fond, texte) ? texte : texteLisible(fond) };
}

type JourColorable = { evenement: Pick<EvenementResume, "code" | "type"> | null; profilCode: string | null; estSansPlanning: boolean };

/** Teinte d'une journée : l'événement retenu, sinon le profil, sinon repos ou « aucun horaire ». */
export function teinteDuJour(jour: JourColorable, couleurs: CouleursPlanning): TeinteCase {
  if (jour.evenement) return resoudreCouleur(couleurs.evenements.get(jour.evenement.code), couleurs.defauts[jour.evenement.type]) ?? TEINTES_PAR_DEFAUT[jour.evenement.type];
  if (jour.profilCode) return resoudreCouleur(couleurs.profils.get(jour.profilCode), couleurs.defauts.travail) ?? "travail";
  if (jour.estSansPlanning) return "sans_planning";
  return resoudreCouleur(undefined, couleurs.defauts.repos) ?? TEINTES_PAR_DEFAUT.repos;
}

export type CouleursDefaut = Record<CategorieCouleurPlanning, CouleurCase | null>;

/** Couleurs par défaut choisies, prêtes pour la légende (null : couleur d'origine). */
export const couleursParDefaut = ({ defauts }: CouleursPlanning): CouleursDefaut =>
  Object.fromEntries(CATEGORIES_COULEUR_PLANNING.map((categorie) => [categorie, resoudreCouleur(undefined, defauts[categorie])])) as CouleursDefaut;

export type CodeColore = { genre: "evenement" | "profil"; code: string; nom: string; couleur: CouleurCase };

const aSaCouleur = (choix: CouleurSaisie | undefined): choix is CouleurDuCode => Boolean(choix && (choix.fond || choix.texte));

/** Codes à couleur propre affichés sur la période (légende), événements d'abord, par code. */
export function codesColoresAffiches(jours: readonly JourColorable[], couleurs: CouleursPlanning): CodeColore[] {
  const evenements = new Map<string, CodeColore>();
  const profils = new Map<string, CodeColore>();
  for (const jour of jours) {
    const teinte = teinteDuJour(jour, couleurs);
    if (!estCouleurLibre(teinte)) continue;
    if (jour.evenement) {
      const choix = couleurs.evenements.get(jour.evenement.code);
      if (aSaCouleur(choix)) evenements.set(jour.evenement.code, { genre: "evenement", code: jour.evenement.code, nom: choix.nom, couleur: teinte });
    } else if (jour.profilCode) {
      const choix = couleurs.profils.get(jour.profilCode);
      if (aSaCouleur(choix)) profils.set(jour.profilCode, { genre: "profil", code: jour.profilCode, nom: choix.nom, couleur: teinte });
    }
  }
  const parCode = (a: CodeColore, b: CodeColore) => a.code.localeCompare(b.code, "fr");
  return [...[...evenements.values()].sort(parCode), ...[...profils.values()].sort(parCode)];
}

/** Un événement ou un profil horaire, avec sa couleur dans le planning. */
export type CodeAColorer = CouleurSaisie & { id: string; code: string; nom: string; type: string };

export type CodesAColorer = { evenements: CodeAColorer[]; profils: CodeAColorer[]; defauts: Record<CategorieCouleurPlanning, CouleurSaisie> };

/** Couleur d'un code (`evenement`, `profil`) ou d'une catégorie (`defaut`, l'identifiant est alors la catégorie). */
export type ChoixCouleur = CouleurSaisie & { genre: "evenement" | "profil" | "defaut"; id: string };

/** Nom du champ de formulaire qui porte le fond ou le texte d'un code ou d'une catégorie. */
export const cleChoixCouleur = (genre: ChoixCouleur["genre"], id: string) => `${genre}:${id}`;

const FORMAT_IDENTIFIANT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FORMAT_CLE = /^(evenement|profil|defaut):([^:]+):(fond|texte)$/;

const idValide = (genre: string, id: string) => (genre === "defaut" ? (CATEGORIES_COULEUR_PLANNING as readonly string[]).includes(id) : FORMAT_IDENTIFIANT.test(id));

export type ErreurChoixCouleur = "invalide" | "trop" | "illisible";

/**
 * Couleurs envoyées par le formulaire « Couleurs du planning » : champs
 * `<evenement|profil|defaut>:<id>:<fond|texte>`, valeur vide (aucune) ou `#rrggbb`. Les autres
 * champs sont ignorés ; un identifiant ou une couleur invalide, ou un texte illisible sur le
 * fond choisi avec lui, refuse tout l'envoi.
 */
export function lireChoixCouleurs(entrees: Iterable<[string, unknown]>, maximum: number): { ok: true; choix: ChoixCouleur[] } | { ok: false; erreur: ErreurChoixCouleur } {
  const parCle = new Map<string, ChoixCouleur>();
  for (const [cle, valeur] of entrees) {
    const correspondance = FORMAT_CLE.exec(cle);
    if (!correspondance) continue;
    const [, genre, idLu, partie] = correspondance;
    const couleur = typeof valeur === "string" ? valeur.trim().toLowerCase() : null;
    if (!idValide(genre, idLu) || couleur === null || (couleur !== "" && !FORMAT_COULEUR.test(couleur))) return { ok: false, erreur: "invalide" };
    const id = idLu.toLowerCase();
    const cleCode = cleChoixCouleur(genre as ChoixCouleur["genre"], id);
    let choix = parCle.get(cleCode);
    if (!choix) {
      if (parCle.size >= maximum) return { ok: false, erreur: "trop" };
      choix = { genre: genre as ChoixCouleur["genre"], id, fond: null, texte: null };
      parCle.set(cleCode, choix);
    }
    choix[partie as "fond" | "texte"] = couleur === "" ? null : couleur;
  }
  const choix = [...parCle.values()];
  if (choix.some(({ fond, texte }) => fond && texte && !estLisible(fond, texte))) return { ok: false, erreur: "illisible" };
  return { ok: true, choix };
}
