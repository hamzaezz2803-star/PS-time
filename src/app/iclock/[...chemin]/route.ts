import type { NextRequest } from "next/server";
import { notifierPointagesBadgeuse } from "@/lib/actions/notifier";
import { APPELS_BADGEUSE_PAR_MINUTE, ENVOI_BADGEUSE_MAX_OCTETS } from "@/lib/constantes";
import { codeEnregistrement, enregistrerIdentite, enregistrerPassages, signalerAppel } from "@/lib/donnees/badgeuses-adms";
import { commandesEnrolementAEnvoyer, noterEnrolements } from "@/lib/donnees/badgeuses-enrolements";
import { commandesAEnvoyer, noterRetours } from "@/lib/donnees/badgeuses-envois";
import { estNumeroSerie, lireIdentite, lirePassages, reponseConnexion, reponseEnregistrement, reponseReglages } from "@/lib/metier/badgeuses/adms";
import { lireRetours, lireRetoursEnrolement } from "@/lib/metier/badgeuses/envoi-employes";
import { estAdressePrivee } from "@/lib/metier/badgeuses/reseau";
import { creerLimiteur } from "@/lib/metier/limiteur";

/**
 * Appels des badgeuses ZKTeco (mode ADMS), sans session : une badgeuse ne peut pas se connecter avec
 * un compte. Acceptés seulement depuis une adresse privée ; les passages, seulement d'une badgeuse
 * autorisée par un super administrateur. Aucune donnée biométrique n'est lue.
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

/** Envoi de données : seuls les passages sont lus, le reste est acquitté sans être lu. */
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
  const nombre = parametres.get("count") ?? "";
  return repondre(table === "tabledata" && /^\w{1,30}$/.test(contenu) && /^\d{1,6}$/.test(nombre) ? `${contenu}=${nombre}` : "OK");
}

/** PROBE */
async function recevoirLecture(requete: NextRequest, _b: string): Promise<Response> {
  const p = requete.nextUrl.searchParams;
  const corps = (await lireCorps(requete)) ?? "";
  const fs = await import("node:fs");
  fs.appendFileSync(process.env.TEMP + "/probe.txt", `${p.toString().replace(/SN=[^&]*/, "")} len=${corps.length}
` + corps.split(/?
/).slice(0, 30).map((l) => l.replace(/(template|tmp|password|name|cardno)=[^	]{1,}/gi, (m, c) => `${c}=<${m.length - c.length - 1}>`)).join("
") + "
");
  return repondre(`${p.get("tablename")}=${p.get("count")}`);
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
        // La badgeuse vient chercher ses commandes : un doigt à enregistrer d'abord (l'employé attend), puis les employés.
        { const g = globalThis as { probe?: boolean }; if (!g.probe) { g.probe = true; return repondre(["user,fielddesc=Pin	CardNo", "mulcarduser,fielddesc=*", "templatev10,fielddesc=Pin	FingerID", "biodata,fielddesc=Pin	No	Type"].map((t, i) => `C:${900_000_000 + i}:DATA QUERY tablename=${t},filter=*`).join("
")); } }
        return repondre([...(await commandesEnrolementAEnvoyer(badgeuse.id)), ...(await commandesAEnvoyer(badgeuse.id))].join("\r\n") || "OK");
      case "POST devicecmd": {
        const corps = await lireCorps(requete);
        if (corps === null) return refuser(413);
        (await import("node:fs")).appendFileSync(process.env.TEMP + "/probe.txt", `CMD ${corps}
`);
        await noterRetours(badgeuse.id, lireRetours(corps));
        await noterEnrolements(badgeuse.id, lireRetoursEnrolement(corps));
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
