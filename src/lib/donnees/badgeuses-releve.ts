import "server-only";

import { notifierPointagesBadgeuse } from "@/lib/actions/notifier-badgeuse";
import { passagesDeTransactions, transactionsNouvelles } from "@/lib/metier/badgeuses/adms";
import { identifiantsDeTables } from "@/lib/metier/badgeuses/identifiants";
import { enregistrerPassages } from "./badgeuses-adms";
import { lireTablesC3 } from "./badgeuses-c3";
import { enregistrerLecture, reclamerLecture } from "./badgeuses-identifiants";

type Badgeuse = { id: string; modele: string | null };

// Mémoire du serveur : dernier passage traité, relevé en cours et dernier échec signalé, par badgeuse.
const dernierIndex = new Map<string, number>();
const enCours = new Set<string>();
const enEchec = new Set<string>();

/** Passages pas encore traités ; au démarrage du serveur, tous (un passage déjà enregistré est reconnu). */
async function releverPassages(badgeuse: Badgeuse, adresse: string): Promise<void> {
  const [lignes] = await lireTablesC3(adresse, [{ table: "transaction", champs: ["index", "pin", "verified", "eventtype", "time_second"] }]);
  const { nouvelles, dernier } = transactionsNouvelles(lignes, dernierIndex.get(badgeuse.id) ?? null);
  if (nouvelles.length > 0) {
    const { bilan, crees } = await enregistrerPassages(badgeuse.id, passagesDeTransactions(nouvelles));
    await notifierPointagesBadgeuse(badgeuse.modele, crees);
    console.info("Passages relevés sur une badgeuse", { badgeuse: badgeuse.id, ...bilan });
  }
  dernierIndex.set(badgeuse.id, dernier);
}

async function lireIdentifiants(badgeuse: Badgeuse, adresse: string): Promise<void> {
  const debut = await reclamerLecture(badgeuse.id);
  if (!debut) return;
  const [personnes, empreintes] = await lireTablesC3(adresse, [
    { table: "user", champs: ["pin", "cardno"] },
    { table: "templatev10", champs: ["pin", "fingerid", "valid"] },
  ]);
  await enregistrerLecture(badgeuse.id, debut, identifiantsDeTables(personnes, empreintes), { personnes: personnes.length, empreintes: empreintes.length });
}

/**
 * Relève directement une badgeuse qui vient d'appeler (port 4370) : ses nouveaux passages, car elle
 * peut cesser de les envoyer, puis ses badges et empreintes s'il est temps. Un seul relevé à la fois.
 */
export async function releverBadgeuse(badgeuse: Badgeuse, adresse: string): Promise<void> {
  if (enCours.has(badgeuse.id)) return;
  enCours.add(badgeuse.id);
  try {
    // Le service de synchronisation (installateur Windows) relève déjà les passages : une seule connexion à la fois.
    if (process.env.PS_TIME_SERVICE_POINTAGES !== "1") await releverPassages(badgeuse, adresse);
    await lireIdentifiants(badgeuse, adresse);
    enEchec.delete(badgeuse.id);
  } catch (erreur) {
    // Signalé une fois, pas à chaque appel.
    if (!enEchec.has(badgeuse.id)) console.error("Échec du relevé d'une badgeuse", { badgeuse: badgeuse.id, type: erreur instanceof Error ? erreur.message : "inconnu" });
    enEchec.add(badgeuse.id);
  } finally {
    enCours.delete(badgeuse.id);
  }
}
