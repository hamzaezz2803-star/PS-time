import { z } from "zod";
import { ETATS_POINTAGE } from "@/lib/constantes";

// Fichiers du service de synchronisation des pointages, relus à chaque démarrage : un fichier
// abîmé ou modifié à la main est écarté plutôt que de fausser les curseurs.

const curseurs = z.object({ fichier: z.number().int().min(-1), base: z.number().int().min(-1) });

export const schemaEtatService = z.object({
  /** Par numéro de série de badgeuse. */
  curseurs: z.record(z.string(), curseurs),
  /** Dernier type pointé par matricule, pour deviner l'entrée ou la sortie quand la base est injoignable. */
  derniersEtats: z.record(z.string(), z.object({ jour: z.string(), etat: z.enum(ETATS_POINTAGE) })),
});
export type EtatService = z.infer<typeof schemaEtatService>;

/** Copie locale de ce qu'il faut pour travailler sans la base : badgeuses autorisées et employés. */
export const schemaCopieLocale = z.object({
  badgeuses: z.array(z.object({ id: z.string(), numeroSerie: z.string(), modele: z.string().nullable(), adresse: z.string() })),
  employes: z.array(z.object({ matricule: z.string(), nomPrenom: z.string(), numeroBadge: z.string() })),
});
export type CopieLocale = z.infer<typeof schemaCopieLocale>;
