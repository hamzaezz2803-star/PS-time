"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { peutAccederPage } from "@/lib/actions/droits";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_HORAIRE_DYNAMIQUE, LIMITE_EMPLOYES_SELECTION } from "@/lib/constantes";
import {
  changerEtatRegle as changerEtatEnBase,
  enregistrerEmployesRegle,
  enregistrerRegle as enregistrerEnBase,
  supprimerRegleParId,
  type ResultatRegle,
} from "@/lib/donnees/horaire-dynamique";
import { TEXTES_HORAIRE_DYNAMIQUE as textes } from "@/lib/textes/horaire-dynamique";
import { validerRegleHoraire } from "@/lib/validation/regle-horaire";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();
const listeEmployes = z.array(z.uuid()).max(LIMITE_EMPLOYES_SELECTION);
/** Code de la règle, seulement pour le message affiché (la règle est relue par son identifiant). */
const codeRegle = z.string().regex(/^[A-Z0-9]{1,3}$/);

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} (horaire dynamique)`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
}

/** Message à afficher pour un refus de la base de données (règle introuvable, profil, code ou libellé pris). */
function messageRefus(erreur: Exclude<ResultatRegle, { ok: true }>["erreur"]): EtatFormulaire {
  if (erreur === "code") return { erreursChamps: { code: textes.erreurs.codeExistant } };
  if (erreur === "libelle") return { erreursChamps: { libelle: textes.erreurs.libelleExistant } };
  if (erreur === "profil") return { erreursChamps: { plages: textes.erreurs.profilIntrouvable } };
  return { message: textes.introuvable };
}

/** Crée une règle (sans `id`) ou la modifie (avec `id`) avec toutes ses plages. */
export async function enregistrerRegle(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("horaire_dynamique"))) return { message: textes.droits };

  const id = formulaire.get("id") ? identifiant.safeParse(formulaire.get("id")) : null;
  if (id && !id.success) return { message: textes.introuvable };
  const validation = validerRegleHoraire(formulaire);
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };

  try {
    const resultat = await enregistrerEnBase(id ? id.data : null, validation.donnees);
    if (!resultat.ok) {
      if (resultat.erreur === "introuvable") refresh();
      return messageRefus(resultat.erreur);
    }
    refresh();
    const { code, libelle } = validation.donnees;
    await notifier("regle_horaire", id ? "modification" : "creation", `${code} · ${libelle}`, CHEMIN_HORAIRE_DYNAMIQUE);
    return { succes: { message: id ? textes.modifie : textes.cree, idSelectionne: resultat.id } };
  } catch (erreur) {
    journaliserEchec("de l'enregistrement d'une règle", erreur);
    return { message: textes.echec };
  }
}

/** Active ou désactive une règle (interrupteur de la liste). */
export async function changerEtatRegle(id: string, estActif: boolean): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("horaire_dynamique"))) return { message: textes.droits };
  const analyse = identifiant.safeParse(id);
  if (!analyse.success || typeof estActif !== "boolean") return { message: textes.introuvable };

  try {
    const trouvee = await changerEtatEnBase(analyse.data, estActif);
    refresh();
    if (!trouvee) return { message: textes.introuvable };
    await notifier("regle_horaire", "modification", estActif ? textes.actif : textes.inactif, CHEMIN_HORAIRE_DYNAMIQUE);
    return { succes: { message: estActif ? textes.active : textes.desactivee, idSelectionne: analyse.data } };
  } catch (erreur) {
    journaliserEchec("du changement d'état d'une règle", erreur);
    return { message: textes.echec };
  }
}

export async function supprimerRegle(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("horaire_dynamique"))) return { message: textes.droits };

  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.introuvable };
  try {
    await supprimerRegleParId(id.data);
  } catch (erreur) {
    journaliserEchec("de la suppression d'une règle", erreur);
    return { message: textes.echec };
  }
  refresh();
  await notifier("regle_horaire", "suppression", null, CHEMIN_HORAIRE_DYNAMIQUE);
  return { succes: { message: textes.supprime, idSelectionne: null } };
}

/** Fixe les employés d'une règle (cases cochées) ; ceux qui la perdent reprennent leur rotation. */
export async function enregistrerEmployes(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("horaire_dynamique"))) return { message: textes.droits };

  const regle = identifiant.safeParse(formulaire.get("regle"));
  const code = codeRegle.safeParse(formulaire.get("code"));
  if (!regle.success || !code.success) return { message: textes.erreurs.regleIntrouvable };
  const analyse = listeEmployes.safeParse(formulaire.getAll("employes"));
  if (!analyse.success) return { message: textes.erreurs.employesIntrouvables };
  const ids = [...new Set(analyse.data)];
  try {
    const resultat = await enregistrerEmployesRegle(regle.data, ids);
    if (resultat === "regle") return { message: textes.erreurs.regleIntrouvable };
    if (resultat === "employes") return { message: textes.erreurs.employesIntrouvables };
  } catch (erreur) {
    journaliserEchec("de l'enregistrement des employés", erreur);
    return { message: textes.echec };
  }
  refresh();
  const message = textes.employesEnregistres(code.data, ids.length);
  await notifier("horaire_dynamique", "modification", message, CHEMIN_HORAIRE_DYNAMIQUE);
  return { succes: { message, idSelectionne: null } };
}
