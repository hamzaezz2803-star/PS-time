CREATE TABLE "badgeuses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero_serie" varchar(30) NOT NULL,
	"modele" varchar(60),
	"version" varchar(60),
	"adresse" varchar(45) NOT NULL,
	"est_autorisee" boolean DEFAULT false NOT NULL,
	"dernier_contact_le" timestamp (3) with time zone NOT NULL,
	"dernier_passage_le" timestamp (3) with time zone,
	"badge_inconnu" varchar(30),
	"badge_inconnu_le" timestamp (3) with time zone,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "badgeuses_numero_serie_format" CHECK ("badgeuses"."numero_serie" ~ '^[A-Za-z0-9]{6,30}$'),
	CONSTRAINT "badgeuses_badge_inconnu_complet" CHECK (("badgeuses"."badge_inconnu" IS NULL) = ("badgeuses"."badge_inconnu_le" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "badgeuses_numero_serie_idx" ON "badgeuses" USING btree ("numero_serie");--> statement-breakpoint
-- Ajout à la main (Drizzle ne l'écrit pas) : déclencheur de date de modification.
CREATE TRIGGER badgeuses_modifie_le BEFORE UPDATE ON "badgeuses" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
