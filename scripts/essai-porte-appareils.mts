/**
 * Essai jetable du droit de porte : échanges avec les appareils (voir essai-porte.mts).
 * Seuls des codes, des heures et des numéros sont lus : ni nom affiché, ni carte, ni donnée biométrique.
 */
import { lireTablesC3 } from "../src/lib/donnees/badgeuses-c3.ts";
import { type IdentifiantsAppareil, requeteIsapi } from "../src/lib/donnees/badgeuses-hikvision.ts";
import { corpsPersonne, corpsRechercheEvenements, lirePagePersonnes } from "../src/lib/metier/badgeuses/hikvision.ts";
import { passagesDeTransactions } from "../src/lib/metier/badgeuses/adms.ts";

/** Événement brut : « code » est ce que l'essai cherche à relever. */
export type EvenementBrut = { cle: string; heure: string; code: string; numero: string; verification: string };
export type Lecteur = () => Promise<EvenementBrut[]>;

const PAGES_MAX = 1000;
const estObjet = (valeur: unknown): valeur is Record<string, unknown> => typeof valeur === "object" && valeur !== null;
const texte = (valeur: unknown): string => (typeof valeur === "string" || typeof valeur === "number" ? String(valeur) : "");

/** F22 : toute la mémoire des passages, refus compris. */
export const lecteurF22 =
  (adresse: string): Lecteur =>
  async () => {
    const [lignes] = await lireTablesC3(adresse, [{ table: "transaction", champs: ["index", "pin", "verified", "eventtype", "time_second"] }]);
    return lignes.map((ligne) => {
      // Numéro remplacé pour la seule lecture de l'heure : un événement sans personne doit aussi s'afficher.
      const [passage] = passagesDeTransactions([{ ...ligne, pin: "1" }]);
      return {
        cle: ligne.index,
        heure: passage ? `${passage.jour} ${passage.heure}:${String(passage.secondes).padStart(2, "0")}` : "",
        code: ligne.eventtype,
        numero: ligne.pin === "0" ? "" : ligne.pin,
        verification: ligne.verified,
      };
    });
  };

/** F22 : nombre de permissions de porte d'une personne, et si elle existe sur l'appareil. */
export async function droitF22(adresse: string, numero: string): Promise<{ existe: boolean; permissions: number }> {
  const [personnes, permissions] = await lireTablesC3(adresse, [
    { table: "user", champs: ["pin"] },
    { table: "userauthorize", champs: ["pin", "authorizedoorid"] },
  ]);
  return { existe: personnes.some(({ pin }) => pin === numero), permissions: permissions.filter(({ pin }) => pin === numero).length };
}

/** Recherche du jour, pour un appareil qui refuse la recherche par numéro. */
function corpsDuJour(position: number): string {
  const { AcsEventCond } = JSON.parse(corpsRechercheEvenements(0, position));
  delete AcsEventCond.beginSerialNo;
  const jour = new Date().toISOString().slice(0, 10);
  return JSON.stringify({ AcsEventCond: { ...AcsEventCond, startTime: `${jour}T00:00:00+00:00`, endTime: `${jour}T23:59:59+00:00` } });
}

/** Hikvision : événements bruts, à partir du dernier numéro déjà lu quand l'appareil le permet. */
export function lecteurHikvision(adresse: string, identifiants: IdentifiantsAppareil): Lecteur {
  let dernier = 0;
  let parJour = false;
  return async () => {
    const lus: EvenementBrut[] = [];
    const depuis = dernier + 1;
    let position = 0;
    for (let page = 0; page < PAGES_MAX; page += 1) {
      const corps = parJour ? corpsDuJour(position) : corpsRechercheEvenements(depuis, position);
      const reponse = await requeteIsapi(adresse, identifiants, "POST", "/ISAPI/AccessControl/AcsEvent?format=json", corps);
      if (reponse.status === 400 && !parJour && position === 0) {
        await reponse.body?.cancel();
        parJour = true;
        continue;
      }
      const json: unknown = reponse.ok ? await reponse.json().catch(() => null) : null;
      const resultat = estObjet(json) ? json.AcsEvent : null;
      if (!estObjet(resultat)) throw new Error(`Réponse inattendue de l'appareil (HTTP ${reponse.status}).`);
      const liste = Array.isArray(resultat.InfoList) ? resultat.InfoList.filter(estObjet) : [];
      for (const e of liste) {
        lus.push({ cle: texte(e.serialNo), heure: texte(e.time), code: `${texte(e.major)}/${texte(e.minor)}`, numero: texte(e.employeeNoString), verification: texte(e.currentVerifyMode) });
        dernier = Math.max(dernier, Number(e.serialNo) || 0);
      }
      position += liste.length;
      if (resultat.responseStatusStrg !== "MORE" || liste.length === 0) break;
    }
    return lus;
  };
}

type FicheHikvision = { nom: string; validite: { debut: string; fin: string }; porte: string };

/** Fiche d'une seule personne ; null si elle n'est pas sur l'appareil. */
export async function ficheHikvision(adresse: string, identifiants: IdentifiantsAppareil, numero: string): Promise<FicheHikvision | null> {
  const corps = JSON.stringify({ UserInfoSearchCond: { searchID: "ps-time-essai", searchResultPosition: 0, maxResults: 1, EmployeeNoList: [{ employeeNo: numero }] } });
  const reponse = await requeteIsapi(adresse, identifiants, "POST", "/ISAPI/AccessControl/UserInfo/Search?format=json", corps);
  const json: unknown = reponse.ok ? await reponse.json().catch(() => null) : null;
  const page = lirePagePersonnes(json);
  if (!page) throw new Error(`Réponse inattendue de l'appareil (HTTP ${reponse.status}).`);
  const personne = page.personnes.find((candidate) => candidate.numero === numero);
  if (!personne) return null;
  if (!personne.validite) throw new Error("Validité de la personne illisible : fiche laissée telle quelle.");
  const recherche = estObjet(json) && estObjet(json.UserInfoSearch) ? json.UserInfoSearch.UserInfo : null;
  const brute = Array.isArray(recherche) ? recherche.filter(estObjet).find((fiche) => fiche.employeeNo === numero) : undefined;
  return { nom: personne.nom, validite: personne.validite, porte: `doorRight=${JSON.stringify(brute?.doorRight)} RightPlan=${JSON.stringify(brute?.RightPlan)}` };
}

/** Donne ou retire le seul droit de porte ; nom et validité renvoyés tels qu'ils ont été lus. */
export async function changerPorteHikvision(adresse: string, identifiants: IdentifiantsAppareil, numero: string, fiche: FicheHikvision, ouvre: boolean): Promise<void> {
  const { UserInfo } = JSON.parse(corpsPersonne({ numero, nom: fiche.nom, validite: fiche.validite }));
  const corps = JSON.stringify({ UserInfo: ouvre ? UserInfo : { ...UserInfo, doorRight: "", RightPlan: [] } });
  const reponse = await requeteIsapi(adresse, identifiants, "PUT", "/ISAPI/AccessControl/UserInfo/Modify?format=json", corps);
  const reponseTexte = await reponse.text();
  if (!reponse.ok) throw new Error(`Modification refusée par l'appareil (HTTP ${reponse.status}) : ${reponseTexte.slice(0, 200)}`);
}
