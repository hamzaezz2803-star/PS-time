"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { Camera, KeyRound, LoaderCircle, ShieldCheck, Trash2, Undo2, UserCog } from "lucide-react";
import { modifierProfil } from "@/app/(connecte)/profil/actions";
import { Cadran } from "@/components/connexion/cadran";
import { useChoixPhoto } from "@/components/personnes/utiliser-photo";
import { Bouton } from "@/components/ui/bouton";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { Pastille } from "@/components/ui/pastille";
import { CHEMIN_CHANGER_MOT_DE_PASSE, LONGUEUR_MAX_EMAIL, LONGUEUR_MAX_NOM_UTILISATEUR } from "@/lib/constantes";
import type { Profil } from "@/lib/donnees/profil";
import { initiales } from "@/lib/formats";
import { formaterTelephone } from "@/lib/metier/employes";
import { TEXTES_PROFIL as textes } from "@/lib/textes/profil";
import type { ChampProfil } from "@/lib/validation/profil";
import type { EtatFormulaire } from "@/types";

const ETAT_INITIAL: EtatFormulaire = {};

/** Une ligne de réglages : intitulé à gauche sur ordinateur, au-dessus sur téléphone. */
function Ligne({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 px-5 py-5 sm:px-8 md:grid-cols-[13rem_1fr] md:gap-8">
      <h2 className="text-base font-semibold text-marine md:pt-2">{titre}</h2>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </div>
  );
}

/**
 * Mon profil, une seule fiche : bandeau marine au cadran gradué (signature PS Time) avec la photo
 * qui le chevauche, puis les réglages en lignes et la barre d'enregistrement.
 * Champs contrôlés : une erreur ne vide rien.
 */
export function FormulaireProfil({ profil }: { profil: Profil }) {
  const [valeurs, setValeurs] = useState<Record<ChampProfil, string>>(() => ({
    nom: profil.nom,
    email: profil.email ?? "",
    telephone: profil.telephone ? formaterTelephone(profil.telephone) : "",
  }));
  const [etat, action, enCours] = useActionState(modifierProfil, ETAT_INITIAL);
  const photo = useChoixPhoto(profil.photo);
  const erreurs = etat.erreursChamps;
  const nomAffiche = valeurs.nom.trim() || profil.nom;

  const champ = (nom: ChampProfil, proprietes: { type?: string; maxLength?: number; autoComplete?: string; inputMode?: "tel" | "email"; required?: boolean } = {}) => (
    <ChampFormulaire
      nom={nom}
      libelle={textes.champs[nom]}
      erreur={erreurs?.[nom]}
      value={valeurs[nom]}
      onChange={(evenement) => setValeurs((actuel) => ({ ...actuel, [nom]: evenement.target.value }))}
      {...proprietes}
    />
  );

  return (
    <form action={action} noValidate className="overflow-hidden rounded-2xl border border-bordure bg-surface shadow-carte">
      {/* Bandeau : le cadran déborde à droite, décor seulement. */}
      <div className="relative h-28 overflow-hidden bg-marine sm:h-32">
        <Cadran className="absolute -end-16 -top-24 size-72 opacity-90 sm:-end-8" />
        <Cadran className="absolute -bottom-28 end-40 hidden size-48 opacity-40 md:block" />
      </div>

      {/* Identité : la photo chevauche le bandeau. */}
      <div className="flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="relative -mt-14 size-28 shrink-0 sm:-mt-16 sm:size-32">
            <span className="flex size-full items-center justify-center overflow-hidden rounded-2xl bg-ciel text-3xl font-bold text-marine ring-4 ring-surface shadow-flottant">
              {photo.imageAffichee ? (
                // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) ou route protégée : pas d'optimisation possible.
                <img src={photo.imageAffichee} alt={textes.champs.photo} className="size-full object-cover" />
              ) : (
                <span aria-hidden="true">{initiales(nomAffiche)}</span>
              )}
              {photo.enCours && (
                <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-surface/80">
                  <LoaderCircle className="size-7 animate-spin text-primaire motion-reduce:animate-none" aria-hidden="true" />
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={photo.ouvrirChoix}
              disabled={photo.enCours}
              aria-label={photo.imageAffichee ? textes.photo.changer : textes.photo.choisir}
              className="absolute -bottom-2 -end-2 flex size-11 items-center justify-center rounded-xl bg-primaire text-white ring-4 ring-surface transition-colors duration-150 hover:bg-primaire-survol focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire disabled:opacity-60"
            >
              <Camera className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex min-w-0 flex-col gap-2 sm:pb-1">
            <p className="truncate text-2xl font-bold tracking-tight text-marine sm:text-3xl">{nomAffiche}</p>
            <div className="flex flex-wrap items-center gap-2 text-base text-texte-secondaire">
              <span className="font-medium text-texte">{profil.identifiant}</span>
              <Pastille Icone={profil.estSuperAdmin ? ShieldCheck : UserCog}>
                {profil.estSuperAdmin ? textes.roles.superAdmin : textes.roles.administrateur}
              </Pastille>
            </div>
          </div>
        </div>
        <Link
          href={CHEMIN_CHANGER_MOT_DE_PASSE}
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg border border-bordure bg-surface px-4 text-sm font-semibold text-texte transition-colors duration-150 hover:bg-canevas focus-visible:outline-2 focus-visible:outline-primaire sm:self-end lg:min-h-10"
        >
          <KeyRound className="size-4 text-primaire" aria-hidden="true" />
          {textes.changerMotDePasse}
        </Link>
      </div>

      <div className="divide-y divide-bordure border-t border-bordure">
        <Ligne titre={textes.sections.photo}>
          <div className="flex flex-wrap items-center gap-2">
            <Bouton variante="contour" onClick={photo.ouvrirChoix} disabled={photo.enCours}>
              <Camera className="size-4" aria-hidden="true" />
              {photo.imageAffichee ? textes.photo.changer : textes.photo.choisir}
            </Bouton>
            {photo.imageAffichee && (
              <Bouton variante="fantome" onClick={photo.retirer} disabled={photo.enCours}>
                <Trash2 className="size-4" aria-hidden="true" />
                {textes.photo.retirer}
              </Bouton>
            )}
            {photo.estRetiree && (
              <Bouton variante="fantome" onClick={photo.annulerRetrait}>
                <Undo2 className="size-4" aria-hidden="true" />
                {textes.photo.annulerRetrait}
              </Bouton>
            )}
          </div>
          <div role="alert" aria-live="polite">
            <MessageErreur message={photo.erreurLocale ?? erreurs?.photo} />
          </div>
          {photo.champs}
        </Ligne>

        <Ligne titre={textes.sections.identite}>{champ("nom", { maxLength: LONGUEUR_MAX_NOM_UTILISATEUR, autoComplete: "name", required: true })}</Ligne>

        <Ligne titre={textes.sections.coordonnees}>
          <div className="grid gap-4 lg:grid-cols-2">
            {champ("email", { type: "email", inputMode: "email", maxLength: LONGUEUR_MAX_EMAIL, autoComplete: "email" })}
            {champ("telephone", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
          </div>
        </Ligne>
      </div>

      <div className="flex flex-col gap-3 border-t border-bordure bg-fond px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
        <div role="alert" aria-live="polite" className="flex flex-col gap-2 sm:me-auto">
          <MessageErreur message={etat.message} />
          <MessageSucces message={etat.succes?.message} />
        </div>
        <Bouton type="submit" disabled={enCours || photo.enCours}>
          {enCours && <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {enCours ? textes.enregistrementEnCours : textes.enregistrer}
        </Bouton>
      </div>
    </form>
  );
}
