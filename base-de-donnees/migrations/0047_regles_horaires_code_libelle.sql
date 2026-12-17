ALTER TABLE "regles_horaires" DROP CONSTRAINT "regles_horaires_couleur_valide";--> statement-breakpoint
ALTER TABLE "regles_horaires" DROP CONSTRAINT "regles_horaires_bornes";--> statement-breakpoint
ALTER TABLE "regles_horaires" DROP CONSTRAINT "regles_horaires_jours_valides";--> statement-breakpoint
ALTER TABLE "regles_horaires" DROP CONSTRAINT "regles_horaires_profil_id_profils_horaires_id_fk";
--> statement-breakpoint
DROP INDEX "regles_horaires_profil_idx";--> statement-breakpoint
ALTER TABLE "regles_horaires" ALTER COLUMN "code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "regles_horaires" ALTER COLUMN "libelle" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "regles_horaires_code_idx" ON "regles_horaires" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "regles_horaires_libelle_idx" ON "regles_horaires" USING btree (lower("libelle"));--> statement-breakpoint
ALTER TABLE "employes" DROP COLUMN "horaire_dynamique";--> statement-breakpoint
ALTER TABLE "regles_horaires" DROP COLUMN "debut_minutes";--> statement-breakpoint
ALTER TABLE "regles_horaires" DROP COLUMN "fin_minutes";--> statement-breakpoint
ALTER TABLE "regles_horaires" DROP COLUMN "jours_semaine";--> statement-breakpoint
ALTER TABLE "regles_horaires" DROP COLUMN "profil_id";--> statement-breakpoint
ALTER TABLE "regles_horaires" DROP COLUMN "couleur";--> statement-breakpoint
ALTER TABLE "regles_horaires" ADD CONSTRAINT "regles_horaires_code_valide" CHECK ("regles_horaires"."code" ~ '^[A-Z0-9]{1,3}$');--> statement-breakpoint
ALTER TABLE "regles_horaires" ADD CONSTRAINT "regles_horaires_libelle_non_vide" CHECK (char_length(trim("regles_horaires"."libelle")) > 0);