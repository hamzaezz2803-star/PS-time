"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import {
  changerEtatDepartement,
  insererDepartement,
  listerDepartements,
  mettreAJourDepartement,
  supprimerDepartementParId,
} from "@/lib/donnees/departements";
import { estEncoreReference, indexEnDoublon } from "@/lib/donnees/erreurs";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_DEPARTEMENTS } from "@/lib/constantes";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { peutAcceder } from "@/lib/metier/droits";
import { listerNiveaux } from "@/lib/donnees/niveaux";
import { siteExiste } from "@/lib/donnees/sites";
import { listerResponsablesPossibles } from "@/lib/donnees/utilisateurs";
import { TEXTES_SITES } from "@/lib/textes/sites";
import { nomDejaPris, peutDeplacer } from "@/lib/metier/arbre";
import { conflitDeNiveau } from "@/lib/metier/niveaux";
import { TEXTES_DEPARTEMENTS } from "@/lib/textes/departements";
import { validerDepartement, type DonneesDepartement } from "@/lib/validation/departement";
import type { Departement, EtatFormulaireDepartement, Niveau } from "@/types";

const { erreurs, formulaire: textes } = TEXTES_DEPARTEMENTS;

/** Les droits viennent toujours de la session : page accordée requise. */
async function aLesDroits(): Promise<boolean> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  return peutAcceder(utilisateur, "departements");
}

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} d'une unité`, {
    type: erreur instanceof Error ? erreur.name : "inconnu",
  });
}

/** Erreurs de la fiche d'une unité par rapport aux autres unités et aux niveaux (null : tout est cohérent). */
function verifierUnite(donnees: DonneesDepartement, liste: Departement[], niveaux: Niveau[]): EtatFormulaireDepartement["erreursChamps"] | null {
  const { id, nom, parentId, niveauId } = donnees;
  const actuelle = liste.find((unite) => unite.id === id);
  const parent = liste.find((unite) => unite.id === parentId);
  const niveau = niveaux.find((element) => element.id === niveauId);
  // Un parent ou un niveau désactivé n'est gardé que s'il était déjà celui de l'unité.
  if (parentId && (!parent || (!parent.estActif && actuelle?.parentId !== parentId))) return { parentId: erreurs.parentIntrouvable };
  if (!niveau || (!niveau.estActif && actuelle?.niveauId !== niveauId)) return { niveauId: erreurs.niveauIntrouvable };
  if (id && !peutDeplacer(liste, id, parentId)) return { parentId: erreurs.boucle };
  if (nomDejaPris(liste, nom, parentId, id)) return { nom: erreurs.nomDejaPris };
  const conflit = conflitDeNiveau(liste, niveaux, { id, parentId, niveauId });
  if (conflit) return { niveauId: conflit === "parent" ? erreurs.niveauSousParent : erreurs.niveauSurEnfants };
  return null;
}

/** Crée une unité (sans `id`) ou modifie une unité existante (avec `id`). */
export async function enregistrerDepartement(
  _etatPrecedent: EtatFormulaireDepartement,
  formulaire: FormData,
): Promise<EtatFormulaireDepartement> {
  if (!(await aLesDroits())) return { message: erreurs.droits };

  const validation = validerDepartement(formulaire);
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };
  const { id, ...champs } = validation.donnees;

  let idSelectionne: string;
  try {
    const [liste, niveaux, siteConnu, responsables] = await Promise.all([listerDepartements(), listerNiveaux(), siteExiste(champs.siteId), listerResponsablesPossibles()]);
    if (id && !liste.some((departement) => departement.id === id)) {
      refresh();
      return { message: erreurs.introuvable };
    }
    const erreursChamps = verifierUnite(validation.donnees, liste, niveaux);
    if (erreursChamps) return { erreursChamps };
    if (!siteConnu) return { erreursChamps: { siteId: TEXTES_SITES.champ.introuvable } };
    const responsable = responsables.find((compte) => compte.id === champs.responsableId);
    // Un compte désactivé n'est gardé que s'il était déjà le responsable.
    const dejaResponsable = liste.find((unite) => unite.id === id)?.responsableId === champs.responsableId;
    if (champs.responsableId && (!responsable || (!responsable.estActif && !dejaResponsable))) return { erreursChamps: { responsableId: erreurs.responsableIntrouvable } };

    if (id) {
      await mettreAJourDepartement(id, champs);
      idSelectionne = id;
    } else {
      idSelectionne = await insererDepartement(champs);
    }
  } catch (erreur) {
    const doublon = indexEnDoublon(erreur);
    if (doublon === "departements_code_idx") return { erreursChamps: { code: erreurs.codeDejaPris } };
    if (doublon !== null) return { erreursChamps: { nom: erreurs.nomDejaPris } };
    journaliserEchec("de l'enregistrement", erreur);
    return { message: erreurs.echec };
  }

  await notifier("departement", id ? "modification" : "creation", champs.nom, CHEMIN_DEPARTEMENTS);
  refresh();
  return {
    succes: { message: id ? textes.modifie : textes.cree, idSelectionne },
  };
}

export async function supprimerDepartement(
  _etatPrecedent: EtatFormulaireDepartement,
  formulaire: FormData,
): Promise<EtatFormulaireDepartement> {
  if (!(await aLesDroits())) return { message: erreurs.droits };

  const analyse = z.uuid().safeParse(formulaire.get("id"));
  if (!analyse.success) return { message: erreurs.introuvable };
  const id = analyse.data;

  const liste = await listerDepartements();
  const departement = liste.find((element) => element.id === id);
  if (!departement) {
    refresh();
    return { message: erreurs.introuvable };
  }
  // Vérifié ici pour un message clair ; la clé étrangère (restrict) le garantit aussi en base.
  if (liste.some((element) => element.parentId === id)) {
    return { message: erreurs.aDesEnfants };
  }

  try {
    await supprimerDepartementParId(id);
  } catch (erreur) {
    // Clé étrangère « restrict » : des employés sont encore rattachés à ce département.
    if (estEncoreReference(erreur)) return { message: erreurs.aDesEmployes };
    journaliserEchec("de la suppression", erreur);
    return { message: erreurs.echec };
  }

  await notifier("departement", "suppression", departement.nom, CHEMIN_DEPARTEMENTS);
  refresh();
  return {
    succes: { message: textes.supprime, idSelectionne: departement.parentId },
  };
}

/** Désactive ou réactive une unité. */
async function changerEtat(formulaire: FormData, activer: boolean): Promise<EtatFormulaireDepartement> {
  if (!(await aLesDroits())) return { message: erreurs.droits };
  const id = z.uuid().safeParse(formulaire.get("id"));
  if (!id.success) return { message: erreurs.introuvable };
  try {
    const resultat = await changerEtatDepartement(id.data, activer);
    if (!resultat.ok) {
      if (resultat.erreur !== "introuvable") return { message: erreurs.etat[resultat.erreur] };
      refresh();
      return { message: erreurs.introuvable };
    }
    await notifier("departement", "modification", resultat.nom, CHEMIN_DEPARTEMENTS);
    refresh();
    return { succes: { message: activer ? textes.reactive : textes.desactive, idSelectionne: id.data } };
  } catch (erreur) {
    journaliserEchec("du changement d'état", erreur);
    return { message: erreurs.echec };
  }
}

export async function desactiverDepartement(_etat: EtatFormulaireDepartement, formulaire: FormData): Promise<EtatFormulaireDepartement> {
  return changerEtat(formulaire, false);
}

export async function reactiverDepartement(_etat: EtatFormulaireDepartement, formulaire: FormData): Promise<EtatFormulaireDepartement> {
  return changerEtat(formulaire, true);
}
