-- Effet des types d’événements et événements affectés depuis le Planning (réunion du 02/12/2026). Non destructive.
-- Reprise : un type « présence » garde l’effet présence, un type « absence » devient absence justifiée.
ALTER TABLE "evenements" ADD COLUMN "effet" varchar(20) DEFAULT 'absence_justifiee' NOT NULL;--> statement-breakpoint
UPDATE "evenements" SET "effet" = 'presence' WHERE "type" = 'presence';--> statement-breakpoint
ALTER TABLE "evenements_employes" ADD COLUMN "est_justification" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "evenements_employes_justification_idx" ON "evenements_employes" USING btree ("employe_id","date_debut") WHERE "evenements_employes"."est_justification";--> statement-breakpoint
ALTER TABLE "evenements" ADD CONSTRAINT "evenements_effet_valide" CHECK ("evenements"."effet" IN ('presence', 'presence_distance', 'absence_justifiee', 'absence_non_payee'));--> statement-breakpoint
ALTER TABLE "evenements" ADD CONSTRAINT "evenements_effet_selon_type" CHECK (("evenements"."type" = 'presence') = ("evenements"."effet" IN ('presence', 'presence_distance')));--> statement-breakpoint
ALTER TABLE "evenements_employes" ADD CONSTRAINT "evenements_employes_justification_un_jour" CHECK (NOT "evenements_employes"."est_justification" OR ("evenements_employes"."date_debut" = "evenements_employes"."date_fin" AND "evenements_employes"."debut_minutes" IS NULL));