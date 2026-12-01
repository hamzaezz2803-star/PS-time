/**
 * Envoi des employés vers une badgeuse ADMS : numéro sur l'appareil, commandes et réponses.
 * Seuls le numéro et le nom partent ; ni carte, ni mot de passe, ni empreinte : ce qui est déjà
 * enregistré sur l'appareil n'est pas redéfini. Fonctions pures, testées dans envoi-employes.test.ts.
 */

const LONGUEUR_MAX_NOM = 24;
/** Numéros des commandes d'enregistrement de doigt, loin de ceux des envois d'employés. */
const PREMIER_NUMERO_ENROLEMENT = 500_000_000;
const COMMANDES_PAR_ENROLEMENT = 3;
/** Plage horaire 1 et porte 1 de l'appareil : sans cette permission, un passage reconnu est refusé. */
const PERMISSION = "AuthorizeTimezoneId=1\tAuthorizeDoorId=1\tDevID=1";

/**
 * Numéro de l'employé sur la badgeuse, en chiffres : ceux de son numéro de badge, sans les zéros du
 * début (B1001 donne 1001). null s'il n'y en a pas ou s'il y en a plus de neuf.
 */
export function numeroSurBadgeuse(numeroBadge: string): string | null {
  const chiffres = numeroBadge.replace(/\D/g, "").replace(/^0+/, "");
  return chiffres.length >= 1 && chiffres.length <= 9 ? chiffres : null;
}

/**
 * Employés à envoyer avec leur numéro, et ceux qui n'en ont pas : badge sans chiffre ou numéro
 * partagé. Si le numéro est partagé, seul l'employé dont c'est exactement le badge est envoyé.
 */
export function attribuerNumeros<T extends { numeroBadge: string }>(employes: readonly T[]): { aEnvoyer: T[]; refuses: T[] } {
  const parNumero = new Map<string, T[]>();
  const refuses: T[] = [];
  for (const employe of employes) {
    const numero = numeroSurBadgeuse(employe.numeroBadge);
    if (numero) parNumero.set(numero, [...(parNumero.get(numero) ?? []), employe]);
    else refuses.push(employe);
  }
  const aEnvoyer: T[] = [];
  for (const [numero, groupe] of parNumero) {
    const retenu = groupe.length === 1 ? groupe[0] : groupe.find((employe) => employe.numeroBadge === numero);
    if (retenu) aEnvoyer.push(retenu);
    refuses.push(...groupe.filter((employe) => employe !== retenu));
  }
  return { aEnvoyer, refuses };
}

/** Nom affiché par la badgeuse : une seule ligne, sans séparateur du protocole. */
export const nomPourBadgeuse = (prenom: string, nom: string): string => `${prenom} ${nom}`.replace(/[\p{Cc}=]/gu, " ").replace(/\s+/g, " ").trim().slice(0, LONGUEUR_MAX_NOM);

/** Deux commandes par envoi : la fiche (numéro pair) et la permission de passage (numéro impair). */
export function commandesEnvoi(numeroEnvoi: number, numero: string, nom: string): string[] {
  return [
    `C:${numeroEnvoi * 2}:DATA UPDATE user Pin=${numero}\tName=${nom}`,
    `C:${numeroEnvoi * 2 + 1}:DATA UPDATE userauthorize Pin=${numero}\t${PERMISSION}`,
  ];
}

export type RetourCommande = { numeroEnvoi: number; partie: "fiche" | "permission"; code: number };

/** Réponses de la badgeuse : « ID=12&Return=0&CMD=DATA UPDATE », une par ligne. */
function lireReponses(corps: string): { id: number; code: number }[] {
  const reponses: { id: number; code: number }[] = [];
  for (const ligne of corps.split(/\r?\n/)) {
    const champs = new URLSearchParams(ligne.trim());
    const id = champs.get("ID") ?? "";
    const code = champs.get("Return") ?? "";
    if (/^\d{1,9}$/.test(id) && /^-?\d{1,9}$/.test(code)) reponses.push({ id: Number(id), code: Number(code) });
  }
  return reponses;
}

/** Réponses aux envois d'employés. */
export function lireRetours(corps: string): RetourCommande[] {
  return lireReponses(corps)
    .filter(({ id }) => id < PREMIER_NUMERO_ENROLEMENT)
    .map(({ id, code }) => ({ numeroEnvoi: Math.floor(id / 2), partie: id % 2 === 0 ? "fiche" : "permission", code }));
}

export type StatutEnvoi = "en_cours" | "reussi" | "echec";

/** Statut d'un envoi : un code négatif est un refus ; sans réponse après toutes les tentatives, un échec. */
export function statutEnvoi(envoi: { codeFiche: number | null; codePermission: number | null; estAbandonne: boolean }): StatutEnvoi {
  const codes = [envoi.codeFiche, envoi.codePermission];
  if (codes.some((code) => code !== null && code < 0)) return "echec";
  if (codes.every((code) => code !== null)) return "reussi";
  return envoi.estAbandonne ? "echec" : "en_cours";
}

/**
 * La fiche et la permission (l'employé doit exister), puis l'enregistrement du doigt choisi :
 * l'appareil ouvre son écran pour ce doigt (0 à 4 main gauche, 5 à 9 main droite).
 */
export function commandesEnrolement(numeroDemande: number, numero: string, nom: string, doigt: number): string[] {
  const id = PREMIER_NUMERO_ENROLEMENT + numeroDemande * COMMANDES_PAR_ENROLEMENT;
  return [
    `C:${id}:DATA UPDATE user Pin=${numero}\tName=${nom}`,
    `C:${id + 1}:DATA UPDATE userauthorize Pin=${numero}\t${PERMISSION}`,
    `C:${id + 2}:ENROLL_FP PIN=${numero}\tFID=${doigt}\tRETRY=3\tOVERWRITE=1`,
  ];
}

/** Lecture : toujours les mêmes numéros de commande, au-dessus de tous les autres. */
const PREMIER_NUMERO_LECTURE = 900_000_000;
const LECTURES = [
  { partie: "badges", commande: "DATA QUERY tablename=user,fielddesc=Pin\tCardNo,filter=*" },
  { partie: "empreintes", commande: "DATA QUERY tablename=templatev10,fielddesc=Pin\tFingerID,filter=*" },
] as const;

export type PartieLecture = (typeof LECTURES)[number]["partie"];

/** Demande qui a un badge et quels doigts sont enregistrés : ni mot de passe, ni empreinte demandés. */
export const commandesLecture = (): string[] => LECTURES.map(({ commande }, rang) => `C:${PREMIER_NUMERO_LECTURE + rang}:${commande}`);

/** Parties que la badgeuse a fini de lire ; un refus (code négatif) est écarté. */
export const lireRetoursLecture = (corps: string): { partie: PartieLecture; code: number }[] =>
  lireReponses(corps).flatMap(({ id, code }) => {
    const lecture = LECTURES[id - PREMIER_NUMERO_LECTURE];
    return lecture ? [{ partie: lecture.partie, code }] : [];
  });

export type RetourEnrolement = { numero: number; code: number };

/** Réponses aux seules commandes d'enregistrement de doigt. */
export function lireRetoursEnrolement(corps: string): RetourEnrolement[] {
  return lireReponses(corps)
    .filter(({ id }) => id >= PREMIER_NUMERO_ENROLEMENT && id < PREMIER_NUMERO_LECTURE && (id - PREMIER_NUMERO_ENROLEMENT) % COMMANDES_PAR_ENROLEMENT === COMMANDES_PAR_ENROLEMENT - 1)
    .map(({ id, code }) => ({ numero: Math.floor((id - PREMIER_NUMERO_ENROLEMENT) / COMMANDES_PAR_ENROLEMENT), code }));
}

export type StatutEnrolement = "en_attente" | "sur_badgeuse" | "reussi" | "echec";

/** Une demande sans réponse échoue une fois son délai passé. */
export function statutEnrolement(demande: { code: number | null; demandeLe: Date; envoyeLe: Date | null }, maintenant: Date, delaiMs: number, dureeMs: number): StatutEnrolement {
  if (demande.code !== null) return demande.code === 0 ? "reussi" : "echec";
  const depuis = maintenant.getTime() - (demande.envoyeLe ?? demande.demandeLe).getTime();
  if (demande.envoyeLe) return depuis <= dureeMs ? "sur_badgeuse" : "echec";
  return depuis <= delaiMs ? "en_attente" : "echec";
}
