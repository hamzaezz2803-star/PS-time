-- Notification adressée à un seul compte : demande à signer, réponse à une demande (13/12/2026).
ALTER TABLE "notifications" ADD COLUMN "destinataire_id" uuid;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_destinataire_id_utilisateurs_id_fk" FOREIGN KEY ("destinataire_id") REFERENCES "public"."utilisateurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifications_destinataire_date_idx" ON "notifications" USING btree ("destinataire_id","cree_le");--> statement-breakpoint
-- Différable, comme les autres clés étrangères (import d'une sauvegarde).
ALTER TABLE "notifications" ALTER CONSTRAINT "notifications_destinataire_id_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;
