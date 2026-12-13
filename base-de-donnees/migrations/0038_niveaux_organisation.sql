CREATE TABLE "niveaux" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"libelle" varchar(50) NOT NULL,
	"ordre" integer NOT NULL,
	"est_actif" boolean DEFAULT true NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "niveaux_ordre_unique" UNIQUE("ordre") DEFERRABLE INITIALLY IMMEDIATE,
	CONSTRAINT "niveaux_libelle_non_vide" CHECK (char_length(trim("niveaux"."libelle")) > 0),
	CONSTRAINT "niveaux_ordre_positif" CHECK ("niveaux"."ordre" >= 1)
);
--> statement-breakpoint
ALTER TABLE "departements" ADD COLUMN "code" varchar(20);--> statement-breakpoint
ALTER TABLE "departements" ADD COLUMN "niveau_id" uuid;--> statement-breakpoint
ALTER TABLE "departements" ADD COLUMN "responsable_id" uuid;--> statement-breakpoint
ALTER TABLE "departements" ADD COLUMN "est_actif" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- Reprise des départements existants : niveau d'après la profondeur dans l'arbre, code D001, D002...
-- (modifiables ensuite). Un arbre de plus de quatre étages reçoit « Niveau 5 », « Niveau 6 »...
INSERT INTO "niveaux" ("libelle", "ordre") VALUES ('Organisme', 1), ('Direction', 2), ('Département', 3), ('Service', 4);--> statement-breakpoint
CREATE TABLE "reprise_unites" AS
WITH RECURSIVE "arbre" AS (
	SELECT "id", "nom"::text AS "chemin", 1 AS "profondeur" FROM "departements" WHERE "parent_id" IS NULL
	UNION ALL
	SELECT d."id", a."chemin" || ' / ' || d."nom", a."profondeur" + 1 FROM "departements" d JOIN "arbre" a ON d."parent_id" = a."id"
)
SELECT "id", "profondeur", row_number() OVER (ORDER BY "chemin", "id") AS "rang" FROM "arbre";--> statement-breakpoint
INSERT INTO "niveaux" ("libelle", "ordre")
SELECT 'Niveau ' || n, n FROM generate_series(5, (SELECT coalesce(max("profondeur"), 0) FROM "reprise_unites")) AS n;--> statement-breakpoint
UPDATE "departements" d
SET "code" = 'D' || CASE WHEN r."rang" < 1000 THEN lpad(r."rang"::text, 3, '0') ELSE r."rang"::text END, "niveau_id" = n."id"
FROM "reprise_unites" r JOIN "niveaux" n ON n."ordre" = r."profondeur"
WHERE d."id" = r."id";--> statement-breakpoint
DROP TABLE "reprise_unites";--> statement-breakpoint
ALTER TABLE "departements" ALTER COLUMN "code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "departements" ALTER COLUMN "niveau_id" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "niveaux_libelle_idx" ON "niveaux" USING btree (lower("libelle"));--> statement-breakpoint
ALTER TABLE "departements" ADD CONSTRAINT "departements_niveau_id_niveaux_id_fk" FOREIGN KEY ("niveau_id") REFERENCES "public"."niveaux"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departements" ADD CONSTRAINT "departements_responsable_id_employes_id_fk" FOREIGN KEY ("responsable_id") REFERENCES "public"."employes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "departements_code_idx" ON "departements" USING btree ("code");--> statement-breakpoint
CREATE INDEX "departements_niveau_idx" ON "departements" USING btree ("niveau_id");--> statement-breakpoint
CREATE INDEX "departements_responsable_idx" ON "departements" USING btree ("responsable_id");--> statement-breakpoint
ALTER TABLE "departements" ADD CONSTRAINT "departements_code_format" CHECK ("departements"."code" ~ '^[A-Z0-9][A-Z0-9_-]{0,19}$');--> statement-breakpoint
ALTER TABLE "departements" ALTER CONSTRAINT "departements_niveau_id_niveaux_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "departements" ALTER CONSTRAINT "departements_responsable_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER niveaux_modifie_le BEFORE UPDATE ON "niveaux" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
