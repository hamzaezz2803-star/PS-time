import { after, type NextRequest } from "next/server";
import { notifierPointagesBadgeuse } from "@/lib/actions/notifier-badgeuse";
import { APPELS_BADGEUSE_PAR_MINUTE, ENVOI_BADGEUSE_MAX_OCTETS } from "@/lib/constantes";
import { codeEnregistrement, enregistrerIdentite, enregistrerPassages, signalerAppel } from "@/lib/donnees/badgeuses-adms";
import { commandesEnrolementAEnvoyer, noterEnrolements } from "@/lib/donnees/badgeuses-enrolements";
import { commandesAEnvoyer, noterRetours } from "@/lib/donnees/badgeuses-envois";
import { commandeAdresseAEnvoyer, noterRetourAdresse } from "@/lib/donnees/badgeuses-gestion";
import { signalerChangement } from "@/lib/donnees/badgeuses-identifiants";
import { releverBadgeuse } from "@/lib/donnees/badgeuses-releve";
import { estNumeroSerie, lireIdentite, lirePassages, reponseConnexion, reponseEnregistrement, reponseReglages } from "@/lib/metier/badgeuses/adms";
import { lireRetours, lireRetoursEnrolement } from "@/lib/metier/badgeuses/envoi-employes";
import { lireRetourAdresse } from "@/lib/metier/badgeuses/adresse";
import { estAdressePrivee } from "@/lib/metier/badgeuses/reseau";
import { creerLimiteur } from "@/lib/metier/limiteur";

/**
 * Appels des badgeuses ZKTeco (mode ADMS), sans session : une badgeuse ne peut pas se connecter avec
 * un compte. Acceptés seulement depuis une adresse privée ; les passages, seulement d'une badgeuse
 * autorisée par un super administrateur. Aucune donnée
 * biométrique n'est lue : un envoi d'utilisateurs ou d'empreintes est acquitté sans être lu.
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
async function lireCorps(requete: NextRequest): Promise<string | null> {
  const taille = Number(requete.headers.get("content-length") ?? Number.NaN);
  return Number.isInteger(taille) && taille <= ENVOI_BADGEUSE_MAX_OCTETS ? requete.text() : null;
}

/** « user=18 » : accusé de réception des lignes d'une table. */
function accuser(parametres: URLSearchParams): Response {
  const contenu = parametres.get("tablename") ?? "";
  const nombre = parametres.get("count") ?? "";
  return repondre(/^\w{1,30}$/.test(contenu) && /^\d{1,6}$/.test(nombre) ? `${contenu}=${nombre}` : "OK");
}

/** Envoi de données : seuls les passages sont lus ; un badge ou une empreinte ajouté fait relire la badgeuse. */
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
  if (contenu === "user" || contenu === "templatev10") await signalerChangement(badgeuse.id);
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

    // Après la réponse : la badgeuse peut rester en ligne sans plus rien envoyer.
    if (appel === "GET ping" || appel === "GET getrequest") after(() => releverBadgeuse(badgeuse, adresse));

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
      case "GET getrequest":
        // Un doigt à enregistrer d'abord (l'employé attend) ; l'adresse en dernier, la badgeuse se reconnecte ensuite.
        return repondre(
          [
            ...(await commandesEnrolementAEnvoyer(badgeuse.id)),
            ...(await commandesAEnvoyer(badgeuse.id)),
            ...(await commandeAdresseAEnvoyer(badgeuse.id)),
          ].join("\r\n") || "OK",
        );
      case "POST devicecmd": {
        const corps = await lireCorps(requete);
        if (corps === null) return refuser(413);
        await noterRetours(badgeuse.id, lireRetours(corps));
        await noterEnrolements(badgeuse.id, lireRetoursEnrolement(corps));
        await noterRetourAdresse(badgeuse.id, lireRetourAdresse(corps));
        return repondre("OK");
      }
      case "GET ping":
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

export const GET = traiter;
export const POST = traiter;
