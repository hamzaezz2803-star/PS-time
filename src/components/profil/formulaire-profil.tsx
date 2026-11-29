"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { KeyRound, LoaderCircle } from "lucide-react";
import { modifierProfil } from "@/app/(connecte)/profil/actions";
import { ChampPhoto } from "@/components/personnes/champ-photo";
import { Bouton } from "@/components/ui/bouton";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { CHEMIN_CHANGER_MOT_DE_PASSE, LONGUEUR_MAX_EMAIL, LONGUEUR_MAX_NOM_UTILISATEUR } from "@/lib/constantes";
import type { Profil } from "@/lib/donnees/profil";
import { formaterTelephone } from "@/lib/metier/employes";
import { TEXTES_PROFIL as textes } from "@/lib/textes/profil";
import type { ChampProfil } from "@/lib/validation/profil";
import { cn } from "@/lib/utils";
import type { EtatFormulaire } from "@/types";

const ETAT_INITIAL: EtatFormulaire = {};

function Carte({ titre, children, className }: { titre: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte sm:p-6", className)}>
      <legend className="float-left mb-1 text-lg font-semibold text-marine">{titre}</legend>
      {children}
    </fieldset>
  );
}

function Lecture({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm font-medium text-texte-secondaire">{libelle}</dt>
      <dd className="text-base text-texte">{valeur}</dd>
    </div>
  );
}

/** Mon profil : photo, informations personnelles (contrôlées : une erreur ne vide rien) et compte en lecture seule. */
export function FormulaireProfil({ profil }: { profil: Profil }) {
  const [valeurs, setValeurs] = useState<Record<ChampProfil, string>>(() => ({
    nom: profil.nom,
    email: profil.email ?? "",
    telephone: profil.telephone ? formaterTelephone(profil.telephone) : "",
  }));
  const [etat, action, enCours] = useActionState(modifierProfil, ETAT_INITIAL);
  const erreurs = etat.erreursChamps;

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
    <form action={action} className="grid gap-6 lg:grid-cols-3" noValidate>
      <div className="flex flex-col gap-6">
        <Carte titre={textes.sections.photo}>
          {/* Remonté quand la photo enregistrée change : l'aperçu local est alors remplacé. */}
          <ChampPhoto key={profil.photo ?? "aucune"} photoActuelle={profil.photo} erreur={erreurs?.photo} />
        </Carte>
        <Carte titre={textes.sections.compte}>
          <dl className="flex flex-col gap-3">
            <Lecture libelle={textes.champs.identifiant} valeur={profil.identifiant} />
            <Lecture libelle={textes.champs.role} valeur={profil.estSuperAdmin ? textes.roles.superAdmin : textes.roles.administrateur} />
          </dl>
          <Link
            href={CHEMIN_CHANGER_MOT_DE_PASSE}
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-md px-1 text-sm font-medium text-primaire hover:underline focus-visible:outline-2 focus-visible:outline-primaire lg:min-h-9"
          >
            <KeyRound className="size-4" aria-hidden="true" />
            {textes.changerMotDePasse}
          </Link>
        </Carte>
      </div>

      <div className="flex flex-col gap-6 lg:col-span-2">
        <Carte titre={textes.sections.informations}>
          {champ("nom", { maxLength: LONGUEUR_MAX_NOM_UTILISATEUR, autoComplete: "name", required: true })}
          <div className="grid gap-4 sm:grid-cols-2">
            {champ("email", { type: "email", inputMode: "email", maxLength: LONGUEUR_MAX_EMAIL, autoComplete: "email" })}
            {champ("telephone", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
          </div>
        </Carte>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          <div role="alert" aria-live="polite" className="flex flex-col gap-2 sm:me-auto">
            <MessageErreur message={etat.message} className="rounded-lg border border-erreur/30 bg-erreur/5 p-3" />
            <MessageSucces message={etat.succes?.message} />
          </div>
          <Bouton type="submit" disabled={enCours}>
            {enCours && <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {enCours ? textes.enregistrementEnCours : textes.enregistrer}
          </Bouton>
        </div>
      </div>
    </form>
  );
}
