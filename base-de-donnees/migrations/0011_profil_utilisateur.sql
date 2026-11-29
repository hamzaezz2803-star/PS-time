CREATE TABLE "photos_utilisateurs" (
	"utilisateur_id" uuid PRIMARY KEY NOT NULL,
	"type_mime" varchar(20) NOT NULL,
	"contenu" "bytea" NOT NULL,
	"taille_octets" integer NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photos_utilisateurs_type_mime" CHECK ("photos_utilisateurs"."type_mime" IN ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "photos_utilisateurs_taille" CHECK ("photos_utilisateurs"."taille_octets" BETWEEN 1 AND 524288)
);
--> statement-breakpoint
ALTER TABLE "utilisateurs" ADD COLUMN "telephone" varchar(16);--> statement-breakpoint
ALTER TABLE "photos_utilisateurs" ADD CONSTRAINT "photos_utilisateurs_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "utilisateurs" ADD CONSTRAINT "utilisateurs_telephone" CHECK ("utilisateurs"."telephone" IS NULL OR "utilisateurs"."telephone" ~ '^[+][1-9][0-9]{7,14}$');--> statement-breakpoint
-- Ajouts à la main (Drizzle ne les écrit pas) : déclencheur de date de modification et clé différable (sauvegarde).
CREATE TRIGGER photos_utilisateurs_modifie_le BEFORE UPDATE ON "photos_utilisateurs" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
--> statement-breakpoint
ALTER TABLE "photos_utilisateurs" ALTER CONSTRAINT "photos_utilisateurs_utilisateur_id_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;
