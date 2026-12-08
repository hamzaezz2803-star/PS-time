-- Suppression de l'ancienne couleur du planning (palette fixe), accord du responsable du 02/12/2026.
-- Ses valeurs ont été reprises dans couleur_fond et couleur_texte par la migration 0020.
ALTER TABLE "evenements" DROP CONSTRAINT "evenements_couleur_valide";--> statement-breakpoint
ALTER TABLE "profils_horaires" DROP CONSTRAINT "profils_horaires_couleur_valide";--> statement-breakpoint
ALTER TABLE "evenements" DROP COLUMN "couleur";--> statement-breakpoint
ALTER TABLE "profils_horaires" DROP COLUMN "couleur";