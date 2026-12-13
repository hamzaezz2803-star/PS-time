import { connection } from "next/server";
import { GestionAutorisations } from "@/components/badgeuses/gestion-autorisations";
import { TableauBadgeuses } from "@/components/badgeuses/tableau-badgeuses";
import { OngletsCompteurs } from "@/components/compteurs/onglets-compteurs";
import { Suspense } from "react";

const dep = [{ id: "d1", nom: "Production", parentId: null }, { id: "d2", nom: "Atelier A", parentId: "d1" }, { id: "d3", nom: "Siège", parentId: null }];
const emp = ["Karim Exemple", "Salma Test", "Adil Fictif", "Nadia Modèle", "Omar Essai", "Lina Démo", "Yassine Type", "Hind Cas"].map((nomComplet, i) => ({ id: `e${i}`, nomComplet, matricule: `T00${i + 1}`, departementId: i % 3 === 0 ? "d1" : i % 3 === 1 ? "d2" : "d3", departement: "Production", groupeId: i % 2 ? "g1" : null }));
const groupes = [{ id: "g1", nom: "Équipe Nuit", description: null, membres: [], nombreMembres: 4 }];
const b = { id: "b1", numeroSerie: "TEST12345", modele: "F22", code: "ENT1", libelle: "Entrée principale", departementId: "d1", zone: "Production", version: "Ver 1.0", adresse: "192.168.1.50", estAutorisee: true, estEnLigne: true, dernierContactLe: new Date().toISOString(), dernierPassageLe: new Date().toISOString(), badgeInconnu: null, badgeInconnuLe: null, refus: { employe: "Omar Essai", le: new Date().toISOString() }, envoi: null, nombrePersonnes: 8, nombreEmpreintes: 5, nombreBadges: 8, commandesEnAttente: 0, changementAdresse: null };
const comp = [1, 2, 3].map((n) => ({ id: `c${n}`, code: `C${n}`, nom: ["Temps validé", "Débit / crédit", "Heures de nuit"][n - 1], nomCourt: n, formule: "DUREE_VALIDEE_MIN", remiseCumul: "MOIS", departDroit: null, unite: "heures", description: null, estActif: true, version: 1, numeroPack: null, famille: null, versions: [] }));
const cibles = [{ typeCible: "departement", cible: "Production", dateDebut: "2026-12-01", dateFin: null }, { typeCible: "groupe", cible: "Équipe Nuit", dateDebut: "2026-12-01", dateFin: "2026-12-31" }];
/* eslint-disable @typescript-eslint/no-explicit-any */
async function Contenu() {
  await connection();
  const p = { employes: emp, groupes, departements: dep } as any;
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-7xl flex-col gap-8 p-4">
      <GestionAutorisations autorisations={cibles.map((c, i) => ({ id: `a${i}`, nom: `ENT1 · ${c.cible}`, badgeuse: "ENT1 · Entrée principale", ...c })) as any} choix={{ ...p, badgeuses: [{ id: "b1", nom: "ENT1 · Entrée principale", detail: "Production · n° TEST12345 · Réservée aux autorisés" }, { id: "b2", nom: "ENT2 · Parking", detail: "Siège · n° TEST67890 · Ouverte à tous" }] }} />
      <TableauBadgeuses badgeuses={[b] as any} departements={dep} />
      <OngletsCompteurs affectations={cibles.map((c, i) => ({ id: `f${i}`, nom: `V01 · ${c.cible}`, compteur: "Temps validé", nomCourt: 1, jours: [1, 2, 3, 4, 5], ...c })) as any} choix={{ ...p, compteurs: comp }} />
    </main>
  );
}
export default function Page() {
  return <Suspense><Contenu /></Suspense>;
}
