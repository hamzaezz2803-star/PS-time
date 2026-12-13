import { eq } from "drizzle-orm";
import { obtenirBase } from "@/lib/donnees/base";
import { badgeuses, compteurs, employes, pointages } from "@/lib/donnees/schema";
import { creerAutorisations, employesAutorises, listerAutorisations, listerBadgeusesChoisissables, peutPointerSur, supprimerAutorisationParId, modifierAutorisationParId } from "@/lib/donnees/badgeuses-autorisations";
import { creerAffectationsCompteurs, listerAffectationsCompteurs, reglesDesCompteurs, supprimerAffectationCompteurParId, modifierAffectationCompteurParId } from "@/lib/donnees/affectations-compteurs";
import { enregistrerPassageBadgeuse } from "@/lib/donnees/badgeuses-adms";
import { listerBadgeusesConnues, modifierFicheBadgeuse } from "@/lib/donnees/badgeuses-gestion";
import { chargerDetailJour } from "@/lib/donnees/detail-jour";
import { utilisateurs } from "@/lib/donnees/schema";
const base = obtenirBase();
const [auteur] = await base.select({ id: utilisateurs.id }).from(utilisateurs).limit(1);
const emp = await base.select({ id: employes.id, groupeId: employes.groupeId, departementId: employes.departementId, numeroBadge: employes.numeroBadge }).from(employes).limit(20);
const [b, b2] = await base.insert(badgeuses).values([{ numeroSerie: "VERIFTEMP1", adresse: "10.9.9.9", dernierContactLe: new Date() }, { numeroSerie: "VERIFTEMP2", adresse: "10.9.9.8", dernierContactLe: new Date(0) }]).returning({ id: badgeuses.id });
const creees: string[] = [];
const periode = { dateDebut: "2026-01-01", dateFin: null };
try {
  console.log("ouverte", await peutPointerSur(b.id, emp[0].id, ["2026-12-13"]));
  console.log("cree", await creerAutorisations([b.id], [{ employeId: emp[0].id, groupeId: null, departementId: null }] as never, periode, auteur.id));
  console.log("deja", await creerAutorisations([b.id], [{ employeId: emp[0].id, groupeId: null, departementId: null }] as never, periode, auteur.id));
  console.log("autorise/non/avant", await peutPointerSur(b.id, emp[0].id, ["2026-12-13"]), await peutPointerSur(b.id, emp[1].id, ["2026-12-13"]), await peutPointerSur(b.id, emp[0].id, ["2025-12-13"]));
  console.log("envoi", (await employesAutorises(b.id, emp)).length, "sur", emp.length);
  const avant = (await base.select({ id: pointages.id }).from(pointages)).length;
  console.log("fiche", (await modifierFicheBadgeuse(b.id, { code: "VT1", libelle: "Essai", departementId: emp[0].departementId, adresse: "10.9.9.9" })).ok);
  console.log("code pris", JSON.stringify(await modifierFicheBadgeuse(b2.id, { code: "VT1", libelle: null, departementId: null, adresse: "10.9.9.8" })));
  console.log("hors ligne", JSON.stringify(await modifierFicheBadgeuse(b2.id, { code: null, libelle: null, departementId: null, adresse: "10.9.9.7" })));
  const passage = { numeroBadge: String(emp[1].numeroBadge.replace(/\D/g, "").replace(/^0+/, "")), jour: "2026-12-13", heure: "00:01", secondes: 7, evenement: 0, verification: 4 };
  console.log("passage refuse", JSON.stringify((await enregistrerPassageBadgeuse(b.id, passage as never, new Date())).resultat), "nouveaux pointages", (await base.select({ id: pointages.id }).from(pointages)).length - avant);
  const connue = (await listerBadgeusesConnues()).find((x) => x.id === b.id);
  console.log("connue", connue?.code, !!connue?.zone, "refus signale", !!connue?.refus);
  const liste = (await listerAutorisations()).filter((x) => x.badgeuse.includes("VT1"));
  console.log("liste", liste.length, "modif", await modifierAutorisationParId(liste[0].id, { dateDebut: "2026-01-01", dateFin: "2026-02-01" }), "apres", await peutPointerSur(b.id, emp[0].id, ["2026-12-13"]), "suppr", await supprimerAutorisationParId(liste[0].id));
  console.log("choisissables", (await listerBadgeusesChoisissables()).length);
  const actifs = await base.select({ id: compteurs.id }).from(compteurs).where(eq(compteurs.estActif, true));
  const ids = new Set((await listerAffectationsCompteurs()).map((x) => x.id));
  const avantDetail = await chargerDetailJour(emp[1].id, "2026-12-10");
  const compter = (d: Awaited<ReturnType<typeof chargerDetailJour>>) => (d.ok ? JSON.stringify(d.donnees).match(/"nomCourt"/g)?.length ?? "?" : d.erreur);
  if (actifs.length) {
    console.log("affect", await creerAffectationsCompteurs([actifs[0].id], [{ employeId: emp[0].id, groupeId: null, departementId: null }] as never, { ...periode, jours: [1, 2] }, auteur.id));
    const n = (await listerAffectationsCompteurs()).filter((x) => !ids.has(x.id)); creees.push(...n.map((x) => x.id));
    console.log("jours", n[0].jours, "modif", !!(await modifierAffectationCompteurParId(n[0].id, { ...periode, jours: [1, 2, 3] })), (await reglesDesCompteurs()).size);
    console.log("actifs", actifs.length, "detail autre employe avant/apres", compter(avantDetail), compter(await chargerDetailJour(emp[1].id, "2026-12-10")));
    const d = await chargerDetailJour(emp[0].id, "2026-12-10");
    console.log("jeudi non applique", JSON.stringify(d).includes('"estNonApplique":true'));
  }
} finally {
  for (const id of creees) await supprimerAffectationCompteurParId(id);
  await base.delete(badgeuses).where(eq(badgeuses.id, b.id));
  await base.delete(badgeuses).where(eq(badgeuses.id, b2.id));
  console.log("nettoye");
}
process.exit(0);
