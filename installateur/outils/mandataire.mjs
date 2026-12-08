/**
 * Entrées réseau de PS Time installé sur Windows, devant le serveur Next.js (127.0.0.1, port interne) :
 * - HTTPS : toute l'application (caméra, position et application installable l'exigent) ;
 * - HTTP : seulement les badgeuses (/iclock, elles ne savent pas faire de HTTPS) et le certificat
 *   de l'installation à poser sur les téléphones ; tout le reste est renvoyé vers HTTPS.
 * L'adresse de l'appelant est réécrite (x-forwarded-for) : un client ne peut pas la falsifier,
 * et les contrôles de l'application (adresse privée des badgeuses, limites par IP) restent justes.
 */
import { readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";

const ENTETES_DE_CONNEXION = ["connection", "keep-alive", "proxy-connection", "transfer-encoding", "upgrade"];
const ENTETES_RETIRES = ["x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-forwarded-port", "x-real-ip", "forwarded"];

export const CHEMIN_CERTIFICAT_PUBLIC = "/certificat-ps-time.crt";

const adresseAppelant = (requete) => (requete.socket.remoteAddress ?? "").replace(/^::ffff:/, "");

/** Transmet une requête au serveur interne et renvoie sa réponse telle quelle (longueur comprise). */
function transmettre(requete, reponse, portInterne, protocole) {
  const entetes = { ...requete.headers };
  for (const nom of [...ENTETES_RETIRES, ...ENTETES_DE_CONNEXION]) delete entetes[nom];
  entetes["x-forwarded-for"] = adresseAppelant(requete);
  entetes["x-forwarded-proto"] = protocole;
  if (requete.headers.host) entetes["x-forwarded-host"] = requete.headers.host;

  const versInterne = http.request(
    { host: "127.0.0.1", port: portInterne, method: requete.method, path: requete.url, headers: entetes },
    (reponseInterne) => {
      const entetesReponse = { ...reponseInterne.headers };
      for (const nom of ["connection", "keep-alive"]) delete entetesReponse[nom];
      reponse.writeHead(reponseInterne.statusCode ?? 502, entetesReponse);
      reponseInterne.pipe(reponse);
    },
  );
  versInterne.on("error", () => {
    if (reponse.headersSent) return reponse.destroy();
    reponse.writeHead(503, { "content-type": "text/plain; charset=utf-8", "retry-after": "5" });
    reponse.end("PS Time démarre. Réessayez dans quelques secondes.");
  });
  requete.on("aborted", () => versInterne.destroy());
  requete.pipe(versInterne);
}

/** Adresse HTTPS équivalente : même nom d'hôte, port HTTPS (omis s'il vaut 443). */
function versHttps(requete, portHttps) {
  const hote = (requete.headers.host ?? "localhost").replace(/:\d+$/, "");
  return `https://${hote}${portHttps === 443 ? "" : `:${portHttps}`}${requete.url ?? "/"}`;
}

/** Démarre les deux entrées ; renvoie une promesse résolue quand elles écoutent. */
export function demarrerEntrees({ portInterne, portHttps, portHttp, certificatPfx, motDePasseCertificat, certificatPublic }) {
  const serveurHttps = https.createServer(
    { pfx: readFileSync(certificatPfx), passphrase: motDePasseCertificat },
    (requete, reponse) => transmettre(requete, reponse, portInterne, "https"),
  );

  const serveurHttp = http.createServer((requete, reponse) => {
    const chemin = (requete.url ?? "/").split("?")[0];
    if (chemin === "/iclock" || chemin.startsWith("/iclock/")) {
      return transmettre(requete, reponse, portInterne, "http");
    }
    if (chemin === CHEMIN_CERTIFICAT_PUBLIC && certificatPublic) {
      reponse.writeHead(200, {
        "content-type": "application/x-x509-ca-cert",
        "content-disposition": 'attachment; filename="certificat-ps-time.crt"',
        "x-content-type-options": "nosniff",
      });
      return reponse.end(readFileSync(certificatPublic));
    }
    reponse.writeHead(308, { location: versHttps(requete, portHttps) });
    reponse.end();
  });

  // Exports et sauvegardes peuvent être longs : pas de limite de durée sur une réponse en cours.
  for (const serveur of [serveurHttps, serveurHttp]) serveur.requestTimeout = 0;

  const ecouter = (serveur, port) =>
    new Promise((resoudre, rejeter) => {
      serveur.once("error", rejeter);
      // « :: » : IPv6 et IPv4 à la fois (les adresses IPv4 arrivent en ::ffff:a.b.c.d).
      serveur.listen(port, "::", resoudre);
    });
  return Promise.all([ecouter(serveurHttps, portHttps), ecouter(serveurHttp, portHttp)]);
}
