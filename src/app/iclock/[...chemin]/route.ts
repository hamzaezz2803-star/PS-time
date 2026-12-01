import type { NextRequest } from "next/server";
import { notifierPointagesBadgeuse } from "@/lib/actions/notifier";
import { APPELS_BADGEUSE_PAR_MINUTE, ENVOI_BADGEUSE_MAX_OCTETS, LECTURE_BADGEUSE_MAX_OCTETS } from "@/lib/constantes";
import { codeEnregistrement, enregistrerIdentite, enregistrerPassages, signalerAppel } from "@/lib/donnees/badgeuses-adms";
import { commandesEnrolementAEnvoyer, noterEnrolements } from "@/lib/donnees/badgeuses-enrolements";
import { commandesAEnvoyer, noterRetours } from "@/lib/donnees/badgeuses-envois";
import { commandeAdresseAEnvoyer, noterRetourAdresse } from "@/lib/donnees/badgeuses-gestion";
import { commandesLectureAEnvoyer, noterIdentifiants, terminerLecture } from "@/lib/donnees/badgeuses-identifiants";
import { estNumeroSerie, lireIdentite, lirePassages, reponseConnexion, reponseEnregistrement, reponseReglages } from "@/lib/metier/badgeuses/adms";
import { lireRetours, lireRetoursEnrolement } from "@/lib/metier/badgeuses/envoi-employes";
import { lireRetourAdresse } from "@/lib/metier/badgeuses/adresse";
import { lireIdentifiants, lireRetoursLecture } from "@/lib/metier/badgeuses/identifiants";
import { estAdressePrivee } from "@/lib/metier/badgeuses/reseau";
import { creerLimiteur } from "@/lib/metier/limiteur";

/**
 * Appels des badgeuses ZKTeco (mode ADMS), sans session : une badgeuse ne peut pas se connecter avec
 * un compte. Acceptés seulement depuis une adresse privée ; les passages, seulement d'une badgeuse
 * autorisée par un super administrateur. Des badges et des
 * empreintes, seule la présence est lue : aucune donnée biométrique n'est gardée ni journalisée.
 */

type Contexte = { params: Promise<{ chemin: string[] }> };

const limiteAppels = creerLimiteur(APPELS_BADGEUSE_PAR_MINUTE, 60_000);

/** Texte brut avec sa longueur : certaines badgeuses ne lisent pas une réponse découpée. */
function repondre(texte: string, statut = 200): Response {
  return new Response(texte, {
    status: statut,
    headers: {
      "Content-Type": "text/plain;charset=UTF-8",
      "Content-Length": String(Buffer.byteLength(texte)),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const refuser = (statut: number) => repondre("", statut);

/** Adresse de l'appelant (IPv4 éventuellement écrite en IPv6). */
const adresseAppelant = (requete: NextRequest): string => (requete.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "").replace(/^::ffff:/, "");

/** Corps d'un envoi, null s'il est trop gros ou de taille inconnue. */
async function lireCorps(requete: NextRequest, maximum = ENVOI_BADGEUSE_MAX_OCTETS): Promise<string | null> {
  const taille = Number(requete.headers.get("content-length") ?? Number.NaN);
  return Number.isInteger(taille) && taille <= maximum ? requete.text() : null;
}

/** « user=18 » : accusé de réception des lignes d'une table. */
function accuser(parametres: URLSearchParams): Response {
  const contenu = parametres.get("tablename") ?? "";
  const nombre = parametres.get("count") ?? "";
  return repondre(/^\w{1,30}$/.test(contenu) && /^\d{1,6}$/.test(nombre) ? `${contenu}=${nombre}` : "OK");
}

/** Réponse à une lecture : seule la présence des badges et des empreintes est retenue. */
async function recevoirLecture(requete: NextRequest, badgeuseId: string): Promise<Response> {
  const corps = await lireCorps(requete, LECTURE_BADGEUSE_MAX_OCTETS);
  if (corps === null) return refuser(413);
  await noterIdentifiants(badgeuseId, lireIdentifiants(requete.nextUrl.searchParams.get("tablename") ?? "", corps));
  return accuser(requete.nextUrl.searchParams);
}

/** Envoi de données : passages, badges et empreintes ajoutés sur l'appareil ; le reste est acquitté sans être lu. */
async function recevoirDonnees(requete: NextRequest, badgeuse: { id: string; modele: string | null }): Promise<Response> {
  const parametres = requete.nextUrl.searchParams;
  const table = parametres.get("table") ?? "";
  const contenu = parametres.get("tablename") ?? "";
  const estTransaction = table === "tabledata" && contenu === "transaction";
  if (table === "rtlog" || estTransaction) {
    const corps = await lireCorps(requete);
    if (corps === null) return refuser(413);
    const { bilan, crees } = await enregistrerPassages(badgeuse.id, lirePassages(corps));
    await notifierPointagesBadgeuse(badgeuse.modele, crees);
    if (Object.values(bilan).some((nombre) => nombre > 0)) console.info("Passages reçus d'une badgeuse", { badgeuse: badgeuse.id, ...bilan });
  }
  if (table !== "tabledata") return repondre("OK");
  if (contenu === "user" || contenu === "templatev10") return recevoirLecture(requete, badgeuse.id);
  return accuser(parametres);
}

async function traiter(requete: NextRequest, { params }: Contexte): Promise<Response> {
  const adresse = adresseAppelant(requete);
  if (!estAdressePrivee(adresse)) return refuser(403);
  if (!limiteAppels.autoriser(adresse, Date.now())) return refuser(429);
  const numeroSerie = requete.nextUrl.searchParams.get("SN");
  if (!estNumeroSerie(numeroSerie)) return refuser(400);
  const appel = `${requete.method} ${(await params).chemin.join("/").replace(/\.aspx$/, "")}`;

  try {
    const badgeuse = await signalerAppel(numeroSerie, adresse);
    if (!badgeuse) return refuser(403);
    if (appel === "POST registry") {
      const corps = await lireCorps(requete);
      if (corps === null) return refuser(413);
      await enregistrerIdentite(badgeuse.id, lireIdentite(corps));
    }
    // Pas encore autorisée : la badgeuse garde ses passages et réessaie plus tard.
    if (!badgeuse.estAutorisee) return appel.startsWith("GET ") ? repondre("OK") : refuser(403);

    const session = codeEnregistrement(numeroSerie, "session");
    switch (appel) {
      case "GET cdata":
        return repondre(reponseConnexion(codeEnregistrement(numeroSerie, "code"), session));
      case "POST registry":
        return repondre(reponseEnregistrement(codeEnregistrement(numeroSerie, "code")));
      case "POST push":
        return repondre(reponseReglages(session));
      case "POST cdata":
        return await recevoirDonnees(requete, badgeuse);
      case "POST querydata":
        return await recevoirLecture(requete, badgeuse.id);
      case "GET getrequest":
        // Un doigt à enregistrer d'abord (l'employé attend) ; l'adresse en dernier, la badgeuse se reconnecte ensuite.
        return repondre(
          [
            ...(await commandesEnrolementAEnvoyer(badgeuse.id)),
            ...(await commandesAEnvoyer(badgeuse.id)),
            ...(await commandesLectureAEnvoyer(badgeuse.id)),
            ...(await commandeAdresseAEnvoyer(badgeuse.id)),
          ].join("\r\n") || "OK",
        );
      case "POST devicecmd": {
        const corps = await lireCorps(requete);
        if (corps === null) return refuser(413);
        await noterRetours(badgeuse.id, lireRetours(corps));
        await noterEnrolements(badgeuse.id, lireRetoursEnrolement(corps));
        await terminerLecture(badgeuse.id, lireRetoursLecture(corps));
        await noterRetourAdresse(badgeuse.id, lireRetourAdresse(corps));
        return repondre("OK");
      }
      case "GET ping": { const codes = [401, 403, 404, 406, 410]; return refuser(codes[Math.floor(Date.now() / 36000) % 5]); }
      case "GET ping0":
        return repondre("OK");
      default:
        return refuser(404);
    }
  } catch (erreur) {
    // Rien n'est acquitté : la badgeuse renverra ses passages.
    console.error("Échec d'un appel de badgeuse", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return refuser(503);
  }
}

const tracer = async (requete: NextRequest, contexte: Contexte) => {
  const copie = requete.method === "POST" ? requete.clone() : null;
  const corps = copie ? (await copie.text()).replace(/(template|tmp|password|name|cardno|content)=[^\t\r\n,]*/gi, "$1=*").slice(0, 600) : "";
  const reponse = await traiter(requete, contexte);
  const rendu = (await reponse.clone().text()).replace(/(RegistryCode|SessionID)=\w+/g, "$1=*").slice(0, 400);
  const fs = await import("node:fs");
  fs.appendFileSync("C:/Users/Hamza/AppData/Local/Temp/probe.txt", JSON.stringify([new Date().toISOString().slice(11, 19), requete.method, requete.nextUrl.pathname, requete.nextUrl.search.replace(/SN=[^&]*/, ""), corps, reponse.status, rendu]) + "\n");
  return reponse;
};
export const GET = tracer;
export const POST = tracer;
