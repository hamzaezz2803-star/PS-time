import "server-only";

import { appendFile, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ZodType } from "zod";
import { cheminDuJour, ENTETE_FICHIER_POINTAGES, ligneFichier, type LignePointage } from "@/lib/metier/badgeuses/fichier-pointages";
import { type CopieLocale, type EtatService, schemaCopieLocale, schemaEtatService } from "@/lib/validation/service-pointages";

// Fichiers du service de synchronisation des pointages, sans la base : il doit continuer à écrire
// si elle tombe. Contiennent des matricules et des noms : dossiers réservés aux administrateurs (installer.ps1).

const FICHIER_ETAT = "etat.json";
const FICHIER_COPIE = "copie-locale.json";

const estVide = (chemin: string): Promise<boolean> => stat(chemin).then((infos) => infos.size === 0, () => true);

/**
 * Ajoute les lignes au fichier de leur jour, créé avec son en-tête : uniquement en ajout, jamais
 * de réécriture (le service n'a d'ailleurs pas le droit d'effacer dans ce dossier).
 */
export async function ajouterAuxFichiersDuJour(dossier: string, lignes: readonly LignePointage[]): Promise<void> {
  const parJour = Map.groupBy(lignes, (ligne) => ligne.jour);
  for (const [jour, lignesDuJour] of parJour) {
    const [annee, mois, nom] = cheminDuJour(jour);
    const sousDossier = join(dossier, annee, mois);
    await mkdir(sousDossier, { recursive: true });
    const fichier = join(sousDossier, nom);
    const textes = lignesDuJour.map(ligneFichier);
    if (await estVide(fichier)) textes.unshift(ENTETE_FICHIER_POINTAGES);
    await appendFile(fichier, `${textes.join("\n")}\n`, { encoding: "utf8", flag: "a" });
  }
}

/** Remplace un fichier d'un coup (fichier temporaire puis renommage) : jamais à moitié écrit. */
async function ecrireJson(dossier: string, nom: string, valeur: unknown): Promise<void> {
  await mkdir(dossier, { recursive: true });
  const temporaire = join(dossier, `${nom}.tmp`);
  await writeFile(temporaire, JSON.stringify(valeur), "utf8");
  await rename(temporaire, join(dossier, nom));
}

async function lireJson<T>(dossier: string, nom: string, schema: ZodType<T>): Promise<T | null> {
  try {
    const resultat = schema.safeParse(JSON.parse(await readFile(join(dossier, nom), "utf8")));
    return resultat.success ? resultat.data : null;
  } catch {
    return null;
  }
}

export const lireEtatService = async (dossier: string): Promise<EtatService> =>
  (await lireJson(dossier, FICHIER_ETAT, schemaEtatService)) ?? { curseurs: {}, derniersEtats: {} };

export const enregistrerEtatService = (dossier: string, etat: EtatService): Promise<void> => ecrireJson(dossier, FICHIER_ETAT, etat);

export const lireCopieLocale = async (dossier: string): Promise<CopieLocale> =>
  (await lireJson(dossier, FICHIER_COPIE, schemaCopieLocale)) ?? { badgeuses: [], employes: [] };

export const enregistrerCopieLocale = (dossier: string, copie: CopieLocale): Promise<void> => ecrireJson(dossier, FICHIER_COPIE, copie);
