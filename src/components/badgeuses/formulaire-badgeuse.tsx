"use client";

import { useState } from "react";
import { KeyRound, Network, Tag, TriangleAlert } from "lucide-react";
import { modifierBadgeuse } from "@/app/(connecte)/appareils/actions";
import { useEnvoi } from "@/components/liste/utiliser-envoi";
import { SectionFormulaire } from "@/components/programme/section-formulaire";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { ChampSelection } from "@/components/ui/champ-selection";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { LONGUEUR_MAX_CODE_BADGEUSE, LONGUEUR_MAX_LIBELLE_BADGEUSE } from "@/lib/constantes";
import { optionsArbre, type ElementArbre } from "@/lib/metier/arbre";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { BadgeuseConnue } from "@/types";
import { EtatBadgeuse } from "./ligne-badgeuse";

const { connues, liste, messages } = TEXTES_APPAREILS;
const textes = connues.fiche;

/** Fiche d'une badgeuse : code, libellé, zone et adresse IP ; tous les contrôles sont refaits par le serveur. */
export function FormulaireBadgeuse({
  badgeuse,
  departements,
  onTermine,
  onAnnuler,
}: {
  badgeuse: BadgeuseConnue;
  departements: ElementArbre[];
  onTermine: (message: string) => void;
  onAnnuler: () => void;
}) {
  const { etat, envoyer, enCours } = useEnvoi(modifierBadgeuse, (succes) => onTermine(succes.message), messages.echec);
  const [adresse, setAdresse] = useState(badgeuse.adresse);
  const estZkteco = badgeuse.marque === "zkteco";
  // L'appareil vient chercher sa nouvelle adresse (commande ZKTeco) : il doit être autorisé et en ligne.
  const peutChangerAdresse = estZkteco && badgeuse.estAutorisee && badgeuse.estEnLigne;
  const erreurs = etat.erreursChamps;

  return (
    <form onSubmit={envoyer} noValidate className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="id" value={badgeuse.id} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-bordure bg-fond px-5 py-3 text-sm sm:px-6">
        <span className="text-base font-semibold text-marine">{badgeuse.modele ?? liste.sansNom}</span>
        <span className="text-texte-secondaire">
          {liste.numeroSerie} <span className="font-mono tabular-nums text-texte">{badgeuse.numeroSerie}</span>
        </span>
        <EtatBadgeuse badgeuse={badgeuse} />
      </div>
      <div className="flex flex-1 flex-col gap-7 overflow-y-auto px-5 py-5 sm:px-6">
        <SectionFormulaire titre={textes.identification} icone={Tag}>
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            <ChampFormulaire nom="code" libelle={textes.code} defaultValue={badgeuse.code ?? ""} maxLength={LONGUEUR_MAX_CODE_BADGEUSE} autoComplete="off" erreur={erreurs?.code} className="font-mono uppercase" data-focus-initial />
            <ChampFormulaire nom="libelle" libelle={textes.libelle} defaultValue={badgeuse.libelle ?? ""} maxLength={LONGUEUR_MAX_LIBELLE_BADGEUSE} autoComplete="off" erreur={erreurs?.libelle} />
          </div>
          <ChampSelection nom="departementId" libelle={textes.zone} options={optionsArbre(departements)} optionVide={textes.aucuneZone} defaultValue={badgeuse.departementId ?? ""} erreur={erreurs?.departementId} />
        </SectionFormulaire>
        <SectionFormulaire titre={textes.reseau} icone={Network}>
          <div className="sm:max-w-xs">
            <ChampFormulaire
              nom="adresse"
              libelle={textes.adresse}
              value={adresse}
              onChange={(evenement) => setAdresse(evenement.target.value)}
              readOnly={!peutChangerAdresse}
              inputMode="decimal"
              autoComplete="off"
              maxLength={15}
              required
              erreur={erreurs?.adresse}
              className="font-mono tabular-nums read-only:bg-fond read-only:text-texte-secondaire"
            />
          </div>
          {!peutChangerAdresse && <p className="text-sm text-texte-secondaire">{estZkteco ? connues.adresse.horsLigne : TEXTES_APPAREILS.zktecoSeulement}</p>}
          {adresse.trim() !== badgeuse.adresse && (
            <p role="status" className="flex items-start gap-2 rounded-md bg-attention/5 p-3 text-sm text-attention ring-1 ring-inset ring-attention/25">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {connues.adresse.avertissement}
            </p>
          )}
        </SectionFormulaire>
        {!estZkteco && (
          <SectionFormulaire titre={textes.identifiants} icone={KeyRound}>
            <div className="grid gap-4 sm:grid-cols-2">
              <ChampFormulaire nom="identifiantAppareil" libelle={textes.identifiantAppareil} defaultValue={badgeuse.identifiantAppareil ?? ""} maxLength={60} autoComplete="off" spellCheck={false} erreur={erreurs?.identifiantAppareil} />
              {/* Jamais prérempli : le mot de passe enregistré ne quitte pas le serveur ; vide = gardé. */}
              <ChampFormulaire
                nom="motDePasseAppareil"
                type="password"
                libelle={badgeuse.etatIdentifiants === "a_saisir" ? textes.motDePasseAppareil : textes.nouveauMotDePasse}
                defaultValue=""
                maxLength={64}
                autoComplete="new-password"
                erreur={erreurs?.motDePasseAppareil}
              />
            </div>
          </SectionFormulaire>
        )}
      </div>
      <PiedFormulaire message={etat.message} enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enCours} libelleAnnuler={connues.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
