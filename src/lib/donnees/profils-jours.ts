import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { teinteDuJour } from "@/lib/metier/couleurs-planning";
import type { ProfilPlanningBarre } from "@/types";
import { obtenirBase } from "./base";
import { lireCouleursPlanning } from "./couleurs-planning";
import { employes, profilsHoraires, profilsJours } from "./schema";

/** Profils proposés dans la carte du Planning : tous les profils horaires, par code. */
export async function listerProfilsAffectables(): Promise<ProfilPlanningBarre[]> {
  const [lignes, couleurs] = await Promise.all([
    obtenirBase().select({ id: profilsHoraires.id, code: profilsHoraires.code, nom: profilsHoraires.nom, type: profilsHoraires.type }).from(profilsHoraires).orderBy(asc(profilsHoraires.code)),
    lireCouleursPlanning(),
  ]);
  return lignes.map((ligne) => {
    const estRepos = ligne.type === "repos";
    return { ...ligne, estRepos, teinte: teinteDuJour({ evenement: null, profilCode: estRepos ? null : ligne.code, estSansPlanning: false }, couleurs) };
  });
}

type Pose = { employeId: string; profilId: string; jour: string; saisiPar: string };

export type ResultatPose = { ok: true; employeNom: string; code: string; profilNom: string } | { ok: false; erreur: "profil" | "employe" };

/**
 * Pose un profil horaire sur une journée d'un employé : il remplace celui déjà posé ce jour-là
 * (le dernier dépôt l'emporte). Transaction qui verrouille l'employé.
 */
export async function poserProfilSurJour({ employeId, profilId, jour, saisiPar }: Pose): Promise<ResultatPose> {
  return obtenirBase().transaction(async (transaction) => {
    const [profil] = await transaction.select({ code: profilsHoraires.code, nom: profilsHoraires.nom }).from(profilsHoraires).where(eq(profilsHoraires.id, profilId));
    if (!profil) return { ok: false, erreur: "profil" };
    const [employe] = await transaction.select({ prenom: employes.prenom, nom: employes.nom }).from(employes).where(eq(employes.id, employeId)).for("update");
    if (!employe) return { ok: false, erreur: "employe" };

    await transaction.delete(profilsJours).where(and(eq(profilsJours.employeId, employeId), eq(profilsJours.jour, jour)));
    await transaction.insert(profilsJours).values({ id: crypto.randomUUID(), employeId, profilId, jour, saisiPar });
    return { ok: true, employeNom: `${employe.prenom} ${employe.nom}`, code: profil.code, profilNom: profil.nom };
  });
}

export type ProfilRetire = { employeId: string; employeNom: string; code: string; jour: string };

/** Retire un profil posé sur une journée : elle reprend son horaire normal. Null s'il n'existe plus. */
export async function retirerProfilDuJour(id: string): Promise<ProfilRetire | null> {
  return obtenirBase().transaction(async (transaction) => {
    const [ligne] = await transaction
      .select({ employeId: profilsJours.employeId, jour: profilsJours.jour, code: profilsHoraires.code, prenom: employes.prenom, nom: employes.nom })
      .from(profilsJours)
      .innerJoin(profilsHoraires, eq(profilsHoraires.id, profilsJours.profilId))
      .innerJoin(employes, eq(employes.id, profilsJours.employeId))
      .where(eq(profilsJours.id, id))
      .for("update", { of: profilsJours });
    if (!ligne) return null;
    await transaction.delete(profilsJours).where(eq(profilsJours.id, id));
    return { employeId: ligne.employeId, employeNom: `${ligne.prenom} ${ligne.nom}`, code: ligne.code, jour: ligne.jour };
  });
}
