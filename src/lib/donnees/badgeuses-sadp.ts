import "server-only";

import { randomUUID } from "node:crypto";
import { createSocket } from "node:dgram";
import { ADRESSE_SADP, DELAI_SADP_MS, PORT_SADP } from "@/lib/constantes";
import type { EtatBadgeuse } from "@/lib/metier/badgeuses/etat";
import { lireReponseSadp, sondeSadp } from "@/lib/metier/badgeuses/hikvision";
import { estDansReseaux, type ReseauLocal } from "@/lib/metier/badgeuses/reseau";

/** Sonde SADP envoyée depuis une carte réseau du serveur ; réponses lues pendant le délai. */
function sonderDepuis(adresseLocale: string, delaiMs: number): Promise<string[]> {
  return new Promise((resoudre) => {
    const reponses: string[] = [];
    const socket = createSocket({ type: "udp4", reuseAddr: true });
    let minuterie: NodeJS.Timeout | undefined;
    let estTermine = false;
    // Une seule fois : une erreur pendant l'attente puis la minuterie fermeraient deux fois le socket,
    // et l'exception arrêterait le service des pointages.
    const terminer = () => {
      if (estTermine) return;
      estTermine = true;
      clearTimeout(minuterie);
      try {
        socket.close();
      } catch {
        // Déjà fermé.
      }
      resoudre(reponses);
    };
    socket.on("error", terminer);
    socket.on("message", (message) => reponses.push(message.toString("utf8")));
    socket.bind(0, adresseLocale, () => {
      try {
        socket.setMulticastInterface(adresseLocale);
        socket.send(sondeSadp(randomUUID()), PORT_SADP, ADRESSE_SADP, (erreur) => {
          if (erreur) return terminer();
          minuterie = setTimeout(terminer, delaiMs);
        });
      } catch {
        terminer();
      }
    });
  });
}

/**
 * Terminaux Hikvision des réseaux du serveur : ils répondent à SADP sans mot de passe (modèle,
 * n° de série, version). Seules les adresses des réseaux parcourus sont gardées.
 */
export async function rechercherSadp(reseaux: readonly ReseauLocal[], delaiMs = DELAI_SADP_MS): Promise<EtatBadgeuse[]> {
  const reponses = (await Promise.all(reseaux.map((reseau) => sonderDepuis(reseau.adresseServeur, delaiMs)))).flat();
  const verifieLe = new Date().toISOString();
  const trouvees = new Map<string, EtatBadgeuse>();
  for (const reponse of reponses) {
    const appareil = lireReponseSadp(reponse);
    // Une réponse venue d'une adresse hors des réseaux parcourus est ignorée.
    if (!appareil || trouvees.has(appareil.adresse) || !estDansReseaux(appareil.adresse, reseaux)) continue;
    trouvees.set(appareil.adresse, {
      adresse: appareil.adresse,
      statut: "en_ligne",
      marque: "hikvision",
      nom: appareil.modele,
      numeroSerie: appareil.numeroSerie,
      version: appareil.version,
      heureAppareil: null,
      ecartSecondes: null,
      utilisateurs: null,
      pointages: null,
      verifieLe,
    });
  }
  return [...trouvees.values()];
}
