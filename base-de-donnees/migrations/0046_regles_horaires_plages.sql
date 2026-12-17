CREATE TABLE "plages_regles_horaires" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"regle_id" uuid NOT NULL,
	"debut_minutes" integer NOT NULL,
	"fin_minutes" integer NOT NULL,
	"jours_semaine" varchar(7) DEFAULT '1234567' NOT NULL,
	"profil_id" uuid NOT NULL,
	"couleur" varchar(15) DEFAULT 'bleu' NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plages_regles_horaires_couleur_valide" CHECK ("plages_regles_horaires"."couleur" IN ('bleu', 'vert', 'orange', 'rouge', 'turquoise', 'rose', 'jaune', 'ardoise')),
	CONSTRAINT "plages_regles_horaires_bornes" CHECK ("plages_regles_horaires"."debut_minutes" BETWEEN 0 AND 1439 AND "plages_regles_horaires"."fin_minutes" BETWEEN 1 AND 1440 AND "plages_regles_horaires"."fin_minutes" > "plages_regles_horaires"."debut_minutes"),
	CONSTRAINT "plages_regles_horaires_jours_valides" CHECK ("plages_regles_horaires"."jours_semaine" ~ '^[1-7]{1,7}$')
);
--> statement-breakpoint
ALTER TABLE "employes" ADD COLUMN "regle_horaire_id" uuid;--> statement-breakpoint
ALTER TABLE "regles_horaires" ADD COLUMN "code" varchar(3);--> statement-breakpoint
ALTER TABLE "regles_horaires" ADD COLUMN "libelle" varchar(100);--> statement-breakpoint
ALTER TABLE "plages_regles_horaires" ADD CONSTRAINT "plages_regles_horaires_regle_id_regles_horaires_id_fk" FOREIGN KEY ("regle_id") REFERENCES "public"."regles_horaires"("id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "plages_regles_horaires" ADD CONSTRAINT "plages_regles_horaires_profil_id_profils_horaires_id_fk" FOREIGN KEY ("profil_id") REFERENCES "public"."profils_horaires"("id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE INDEX "plages_regles_horaires_regle_idx" ON "plages_regles_horaires" USING btree ("regle_id");--> statement-breakpoint
CREATE INDEX "plages_regles_horaires_profil_idx" ON "plages_regles_horaires" USING btree ("profil_id");--> statement-breakpoint
ALTER TABLE "employes" ADD CONSTRAINT "employes_regle_horaire_id_regles_horaires_id_fk" FOREIGN KEY ("regle_horaire_id") REFERENCES "public"."regles_horaires"("id") ON DELETE set null ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER plages_regles_horaires_modifie_le BEFORE UPDATE ON "plages_regles_horaires" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();--> statement-breakpoint
-- Reprise (16/12/2026) : chaque ancienne règle devient une plage. Les règles actives sont réunies
-- dans une seule règle « HD », donnée à tous les employés en horaire dynamique (rien ne change pour
-- eux) ; les inactives, dans une règle « HDX » désactivée.
INSERT INTO "regles_horaires" ("id", "code", "libelle", "debut_minutes", "fin_minutes", "jours_semaine", "profil_id", "est_actif", "couleur")
SELECT v.id, v.code, v.libelle, 0, 1, '1234567', (SELECT "profil_id" FROM "regles_horaires" LIMIT 1), v.actif, 'bleu'
FROM (VALUES ('00000000-0000-4000-9000-000000000001'::uuid, 'HD', 'Horaire dynamique', true), ('00000000-0000-4000-9000-000000000002'::uuid, 'HDX', 'Règles désactivées', false)) AS v(id, code, libelle, actif)
WHERE EXISTS (SELECT 1 FROM "regles_horaires" r WHERE r."est_actif" = v.actif AND r."code" IS NULL);--> statement-breakpoint
INSERT INTO "plages_regles_horaires" ("regle_id", "debut_minutes", "fin_minutes", "jours_semaine", "profil_id", "couleur")
SELECT CASE WHEN r."est_actif" THEN '00000000-0000-4000-9000-000000000001'::uuid ELSE '00000000-0000-4000-9000-000000000002'::uuid END,
       r."debut_minutes", r."fin_minutes", r."jours_semaine", r."profil_id", r."couleur"
FROM "regles_horaires" r WHERE r."code" IS NULL;--> statement-breakpoint
UPDATE "employes" SET "regle_horaire_id" = '00000000-0000-4000-9000-000000000001'
WHERE "horaire_dynamique" AND EXISTS (SELECT 1 FROM "regles_horaires" WHERE "id" = '00000000-0000-4000-9000-000000000001');--> statement-breakpoint
DELETE FROM "regles_horaires" WHERE "code" IS NULL;
