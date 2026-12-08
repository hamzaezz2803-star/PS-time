ALTER TABLE "compteurs" DROP CONSTRAINT "compteurs_une_periodicite";--> statement-breakpoint
ALTER TABLE "compteurs" DROP COLUMN "journalier";--> statement-breakpoint
ALTER TABLE "compteurs" DROP COLUMN "hebdomadaire";--> statement-breakpoint
ALTER TABLE "compteurs" DROP COLUMN "mensuel";--> statement-breakpoint
ALTER TABLE "compteurs_versions" DROP COLUMN "journalier";--> statement-breakpoint
ALTER TABLE "compteurs_versions" DROP COLUMN "hebdomadaire";--> statement-breakpoint
ALTER TABLE "compteurs_versions" DROP COLUMN "mensuel";