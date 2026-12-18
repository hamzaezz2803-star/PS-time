ALTER TABLE "badgeuses" DROP CONSTRAINT "badgeuses_numero_serie_format";--> statement-breakpoint
ALTER TABLE "pointages" DROP CONSTRAINT "pointages_moyen";--> statement-breakpoint
ALTER TABLE "badgeuses" ALTER COLUMN "numero_serie" SET DATA TYPE varchar(60);--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "marque" varchar(20) DEFAULT 'zkteco' NOT NULL;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "identifiant_appareil" varchar(60);--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "mot_de_passe_chiffre" text;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "identifiants_refuses_le" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_marque" CHECK ("badgeuses"."marque" IN ('zkteco', 'hikvision'));--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_identifiants_complets" CHECK (("badgeuses"."identifiant_appareil" IS NULL) = ("badgeuses"."mot_de_passe_chiffre" IS NULL));--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_numero_serie_format" CHECK ("badgeuses"."numero_serie" ~ '^[A-Za-z0-9-]{6,60}$');--> statement-breakpoint
ALTER TABLE "pointages" ADD CONSTRAINT "pointages_moyen" CHECK ("pointages"."moyen" IS NULL OR ("pointages"."source" = 'badgeuse' AND "pointages"."moyen" IN ('carte', 'empreinte', 'mot_de_passe', 'visage')));