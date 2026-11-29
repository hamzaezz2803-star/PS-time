CREATE TABLE "jours_feries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jour" date NOT NULL,
	"nom" varchar(100) NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jours_feries_nom_non_vide" CHECK (char_length(trim("jours_feries"."nom")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "jours_feries_jour_idx" ON "jours_feries" USING btree ("jour");--> statement-breakpoint
-- Ajout à la main (Drizzle ne l'écrit pas) : déclencheur de date de modification.
CREATE TRIGGER jours_feries_modifie_le BEFORE UPDATE ON "jours_feries" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
