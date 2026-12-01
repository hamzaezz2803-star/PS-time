ALTER TABLE "badgeuses" ADD COLUMN "nombre_personnes" integer;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "nombre_empreintes" integer;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "adresse_demandee" varchar(15);--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "adresse_demandee_le" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "adresse_envoyee_le" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "adresse_code" integer;--> statement-breakpoint
ALTER TABLE "pointages" ADD COLUMN "moyen" varchar(12);--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_nombres_positifs" CHECK ("badgeuses"."nombre_personnes" >= 0 AND "badgeuses"."nombre_empreintes" >= 0);--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_adresse_demandee_complete" CHECK (("badgeuses"."adresse_demandee" IS NULL) = ("badgeuses"."adresse_demandee_le" IS NULL));--> statement-breakpoint
ALTER TABLE "pointages" ADD CONSTRAINT "pointages_moyen" CHECK ("pointages"."moyen" IS NULL OR ("pointages"."source" = 'badgeuse' AND "pointages"."moyen" IN ('carte', 'empreinte', 'mot_de_passe')));