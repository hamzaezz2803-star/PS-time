-- Le responsable d'une unité est un compte (Administration > Utilisateurs), plus un employé (13/12/2026).
ALTER TABLE "departements" DROP CONSTRAINT "departements_responsable_id_employes_id_fk";
--> statement-breakpoint
-- Un responsable choisi parmi les employés n'a pas d'équivalent : il est à choisir de nouveau.
UPDATE "departements" SET "responsable_id" = NULL WHERE "responsable_id" IS NOT NULL;
--> statement-breakpoint
ALTER TABLE "departements" ADD CONSTRAINT "departements_responsable_id_utilisateurs_id_fk" FOREIGN KEY ("responsable_id") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
-- Différable, comme les autres clés étrangères (import d'une sauvegarde).
ALTER TABLE "departements" ALTER CONSTRAINT "departements_responsable_id_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;
