/**
 * Terminaux Hikvision (contrôle d'accès, ISAPI) : réduit à ce dont PS Time a besoin. Les événements
 * sont rendus au même format que la mémoire d'une ZKTeco (index, pin, verified, eventtype, time),
 * pour que le reste du relevé ne dépende pas de la marque. Fonctions pures, testées dans hikvision.test.ts.
 * Aucune image ni empreinte n'est lue : seuls le numéro d'employé, l'heure et les codes.
 */
import { createHash } from "node:crypto";
import { EVENEMENTS_HIKVISION_PAR_PAGE, FUSEAU_HORAIRE } from "../../constantes.ts";
import { estNumeroSerie } from "./adms.ts";
import { heureLocale, texteHeureLocale } from "./etat.ts";

/** Événement majeur « événement » (passages, porte) ; les autres sont alarmes, incidents, opérations. */
const MAJEUR_EVENEMENT = 5;

/**
 * Codes mineurs d'un passage accepté → code de vérification ZKTeco (même moyen partout).
 * 38 relevé sur l'appareil le 18/12/2026 ; 75 et 1 : codes connus de Hikvision.
 */
const CODES_ACCEPTES: ReadonlyMap<number, string> = new Map([
  [38, "1"], // empreinte
  [75, "15"], // visage
  [1, "4"], // carte
]);
/** Code d'événement ZKTeco d'une ouverture normale ; tout autre événement est écarté. */
const EVENEMENT_RETENU = "0";
const EVENEMENT_ECARTE = "99";

export type EvenementHikvision = { serialNo: number; time: string; major: number; minor: number; employeeNoString?: string };

const estEvenement = (valeur: unknown): valeur is EvenementHikvision => {
  if (typeof valeur !== "object" || valeur === null) return false;
  const e = valeur as Record<string, unknown>;
  return (
    Number.isInteger(e.serialNo) &&
    typeof e.time === "string" &&
    Number.isInteger(e.major) &&
    Number.isInteger(e.minor) &&
    (e.employeeNoString === undefined || typeof e.employeeNoString === "string")
  );
};

/** Ligne au format de la mémoire ZKTeco ; heure ramenée à celle de Casablanca. */
export function ligneDEvenement(e: EvenementHikvision): Record<string, string> {
  const numero = e.employeeNoString?.trim() ?? "";
  const verification = e.major === MAJEUR_EVENEMENT && numero ? CODES_ACCEPTES.get(e.minor) : undefined;
  const instant = new Date(e.time);
  const time = Number.isNaN(instant.getTime()) ? "" : texteHeureLocale(heureLocale(instant, FUSEAU_HORAIRE));
  return { index: String(e.serialNo), pin: verification ? numero : "", verified: verification ?? "", eventtype: verification ? EVENEMENT_RETENU : EVENEMENT_ECARTE, time };
}

export type PageEvenements = { lignes: Record<string, string>[]; encore: boolean };

/** Réponse de /ISAPI/AccessControl/AcsEvent ; null si sa forme est inattendue. */
export function lirePageEvenements(json: unknown): PageEvenements | null {
  if (typeof json !== "object" || json === null || !("AcsEvent" in json)) return null;
  const resultat = json.AcsEvent;
  if (typeof resultat !== "object" || resultat === null) return null;
  const { InfoList: liste = [], responseStatusStrg: statut } = resultat as { InfoList?: unknown; responseStatusStrg?: unknown };
  if (!Array.isArray(liste) || !liste.every(estEvenement)) return null;
  return { lignes: liste.map(ligneDEvenement), encore: statut === "MORE" && liste.length > 0 };
}

/** Recherche de tous les événements à partir d'un numéro, page par page. */
export const corpsRechercheEvenements = (depuis: number, position: number): string =>
  JSON.stringify({ AcsEventCond: { searchID: "ps-time", searchResultPosition: position, maxResults: EVENEMENTS_HIKVISION_PAR_PAGE, major: 0, minor: 0, beginSerialNo: depuis } });

const md5 = (texte: string): string => createHash("md5").update(texte).digest("hex");

export type DemandeDigest = { methode: string; chemin: string; utilisateur: string; motDePasse: string; cnonce: string };

/** En-tête Authorization en réponse au défi Digest de l'appareil ; null si ce n'est pas du Digest. */
export function enteteDigest(defi: string, { methode, chemin, utilisateur, motDePasse, cnonce }: DemandeDigest): string | null {
  if (!/^Digest\s/i.test(defi)) return null;
  const valeurs = new Map([...defi.matchAll(/(\w+)="?([^",]*)"?/g)].map(([, cle, valeur]) => [cle.toLowerCase(), valeur]));
  const realm = valeurs.get("realm") ?? "";
  const nonce = valeurs.get("nonce") ?? "";
  const nc = "00000001";
  const reponse = md5(`${md5(`${utilisateur}:${realm}:${motDePasse}`)}:${nonce}:${nc}:${cnonce}:auth:${md5(`${methode}:${chemin}`)}`);
  const opaque = valeurs.get("opaque");
  return (
    `Digest username="${utilisateur}", realm="${realm}", nonce="${nonce}", uri="${chemin}", qop=auth, nc=${nc}, cnonce="${cnonce}", response="${reponse}"` +
    (opaque ? `, opaque="${opaque}"` : "")
  );
}

/** Sonde SADP : les terminaux Hikvision du réseau répondent sans mot de passe. */
export const sondeSadp = (uuid: string): string => `<?xml version="1.0" encoding="utf-8"?><Probe><Uuid>${uuid}</Uuid><Types>inquiry</Types></Probe>`;

const LONGUEUR_MAX_TEXTE = 60;
const balise = (xml: string, nom: string): string | null => xml.match(new RegExp(`<${nom}>([^<]*)</${nom}>`))?.[1]?.replace(/[^\x20-\x7e]/g, "").trim().slice(0, LONGUEUR_MAX_TEXTE) || null;
const FORMAT_IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/** Réponse SADP d'un terminal ; null sans adresse IPv4 ou sans n° de série valable. */
export function lireReponseSadp(xml: string): { adresse: string; numeroSerie: string; modele: string | null; version: string | null } | null {
  const adresse = balise(xml, "IPv4Address");
  const numeroSerie = balise(xml, "DeviceSN");
  if (!adresse || !FORMAT_IPV4.test(adresse) || !estNumeroSerie(numeroSerie)) return null;
  return { adresse, numeroSerie, modele: balise(xml, "DeviceDescription") ?? balise(xml, "DeviceType"), version: balise(xml, "SoftwareVersion") };
}

/** Écart entre l'heure lue dans /ISAPI/System/time et maintenant, en secondes (positif : l'appareil avance). */
export function ecartHeureIsapi(xml: string, maintenant: Date): number | null {
  const heure = xml.match(/<localTime>([^<]+)<\/localTime>/)?.[1];
  const instant = heure ? new Date(heure) : null;
  return instant && !Number.isNaN(instant.getTime()) ? Math.round((instant.getTime() - maintenant.getTime()) / 1000) : null;
}

/** Recherche par période (ancien micrologiciel) : seules les transactions à partir du n° demandé comptent. */
export const lignesDepuis = (lignes: readonly Record<string, string>[], depuis: number): Record<string, string>[] => lignes.filter((ligne) => Number(ligne.index) >= depuis);

/** Personne telle qu'un terminal Hikvision la connaît : son n° (chiffres du badge) et son nom. */
/** Période où l'appareil accepte la personne (heure locale de l'appareil). */
export type ValiditeHikvision = { debut: string; fin: string };
export type PersonneHikvision = { numero: string; nom: string; validite?: ValiditeHikvision; cartes?: number; empreintes?: number; visages?: number };

/** Badgeuse ouverte à tous : toujours accepté (bornes admises par les appareils Hikvision). */
export const VALIDITE_PERMANENTE: ValiditeHikvision = { debut: "2000-01-01T00:00:00", fin: "2037-12-31T23:59:59" };
/** Non autorisé : validité terminée depuis longtemps, l'appareil refuse le passage mais garde visage et empreintes. */
export const VALIDITE_BLOQUEE: ValiditeHikvision = { debut: "2000-01-01T00:00:00", fin: "2000-01-02T00:00:00" };

/**
 * Validité à poser sur l'appareil d'après les autorisations PS Time de la personne sur cette badgeuse :
 * null = badgeuse ouverte à tous ; liste vide = non autorisée ; sinon du début le plus ancien à la
 * fin la plus lointaine (un trou entre deux périodes reste contrôlé par PS Time à l'arrivée du passage).
 */
export function validiteSurAppareil(periodes: readonly { dateDebut: string; dateFin: string | null }[] | null): ValiditeHikvision {
  if (periodes === null) return VALIDITE_PERMANENTE;
  if (periodes.length === 0) return VALIDITE_BLOQUEE;
  const debut = periodes.reduce((plusTot, { dateDebut }) => (dateDebut < plusTot ? dateDebut : plusTot), periodes[0].dateDebut);
  const fins = periodes.map(({ dateFin }) => dateFin);
  const fin = fins.includes(null) ? null : fins.reduce<string>((plusTard, dateFin) => (dateFin !== null && dateFin > plusTard ? dateFin : plusTard), "");
  return { debut: `${debut}T00:00:00`, fin: fin === null || `${fin}T23:59:59` > VALIDITE_PERMANENTE.fin ? VALIDITE_PERMANENTE.fin : `${fin}T23:59:59` };
}

/**
 * Fiche envoyée (UserInfo/Record ou UserInfo/Modify) : numéro, nom, validité permanente et passage
 * par la porte 1 au modèle horaire 1 (toujours), comme pour une ZKTeco. Jamais de carte, de mot de
 * passe, de visage ni d'empreinte : ils s'enregistrent sur l'appareil.
 */
export const corpsPersonne = ({ numero, nom, validite = VALIDITE_PERMANENTE }: PersonneHikvision): string =>
  JSON.stringify({
    UserInfo: {
      employeeNo: numero,
      name: nom,
      userType: "normal",
      Valid: { enable: true, beginTime: validite.debut, endTime: validite.fin, timeType: "local" },
      doorRight: "1",
      RightPlan: [{ doorNo: 1, planTemplateNo: "1" }],
    },
  });

/** Corps d'une page de la liste des personnes de l'appareil (UserInfo/Search). */
export const corpsRecherchePersonnes = (position: number): string =>
  JSON.stringify({ UserInfoSearchCond: { searchID: "ps-time-personnes", searchResultPosition: position, maxResults: EVENEMENTS_HIKVISION_PAR_PAGE } });

const estObjet = (valeur: unknown): valeur is Record<string, unknown> => typeof valeur === "object" && valeur !== null;

/** Une page de la liste des personnes ; null si la réponse n'en est pas une. */
export function lirePagePersonnes(json: unknown): { personnes: PersonneHikvision[]; encore: boolean } | null {
  const recherche = estObjet(json) ? json.UserInfoSearch : null;
  if (!estObjet(recherche)) return null;
  const fiches = Array.isArray(recherche.UserInfo) ? recherche.UserInfo : [];
  const nombre = (valeur: unknown) => (typeof valeur === "number" && Number.isInteger(valeur) && valeur >= 0 ? valeur : undefined);
  const personnes = fiches.flatMap((fiche): PersonneHikvision[] => {
    if (!estObjet(fiche) || typeof fiche.employeeNo !== "string") return [];
    const personne: PersonneHikvision = { numero: fiche.employeeNo, nom: typeof fiche.name === "string" ? fiche.name : "" };
    // Nombres seulement : l'appareil ne renvoie ici ni carte, ni empreinte, ni visage.
    const valide = estObjet(fiche.Valid) && typeof fiche.Valid.beginTime === "string" && typeof fiche.Valid.endTime === "string" ? { debut: fiche.Valid.beginTime.slice(0, 19), fin: fiche.Valid.endTime.slice(0, 19) } : undefined;
    if (valide) personne.validite = valide;
    const comptes = { cartes: nombre(fiche.numOfCard), empreintes: nombre(fiche.numOfFP), visages: nombre(fiche.numOfFace) };
    return [{ ...personne, ...Object.fromEntries(Object.entries(comptes).filter(([, valeur]) => valeur !== undefined)) }];
  });
  return { personnes, encore: recherche.responseStatusStrg === "MORE" && personnes.length > 0 };
}

/**
 * Ce qu'il faut envoyer : les absentes à ajouter, celles dont le nom a changé à modifier. Les
 * personnes de l'appareil inconnues de PS Time (administrateur...) ne sont jamais retirées.
 */
export function personnesAEnvoyer(
  voulues: readonly PersonneHikvision[],
  presentes: readonly PersonneHikvision[],
  bloquees: readonly PersonneHikvision[] = [],
  { ajouter: avecAjout = true }: { ajouter?: boolean } = {},
) {
  const parNumero = new Map(presentes.map((personne) => [personne.numero, personne]));
  const aChange = (personne: PersonneHikvision) => {
    const presente = parNumero.get(personne.numero);
    if (!presente) return false;
    const validite = personne.validite ?? VALIDITE_PERMANENTE;
    return presente.nom !== personne.nom || (presente.validite !== undefined && (presente.validite.debut !== validite.debut || presente.validite.fin !== validite.fin));
  };
  const ajouter = avecAjout ? voulues.filter((personne) => !parNumero.has(personne.numero)) : [];
  // Un employé non autorisé n'est jamais ajouté : seulement bloqué s'il est déjà sur l'appareil.
  const modifier = [...voulues, ...bloquees].filter(aChange);
  return { ajouter, modifier, dejaPresentes: voulues.filter((personne) => parNumero.has(personne.numero)).length - voulues.filter(aChange).length };
}

/** Ce que la fiche d'un employé montre pour un terminal Hikvision : badge, visage, puis une ligne par empreinte. */
export function identifiantsDesPersonnes(personnes: readonly PersonneHikvision[]): { numero: string; element: "badge" | "visage" | `e${number}` }[] {
  return personnes.flatMap(({ numero, cartes = 0, visages = 0, empreintes = 0 }) => [
    ...(cartes > 0 ? [{ numero, element: "badge" as const }] : []),
    ...(visages > 0 ? [{ numero, element: "visage" as const }] : []),
    ...Array.from({ length: Math.min(empreintes, 10) }, (_, rang) => ({ numero, element: `e${rang + 1}` as const })),
  ]);
}
