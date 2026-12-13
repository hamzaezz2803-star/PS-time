"use client";

import { useState, useTransition } from "react";
import { Check, Inbox, X } from "lucide-react";
import { deciderDemandeConge } from "@/app/(connecte)/presence/demandes-conges/actions";
import { Bouton } from "@/components/ui/bouton";
import { ChampZoneTexte } from "@/components/ui/champ-zone-texte";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { LONGUEUR_MAX_MOTIF_REFUS } from "@/lib/constantes";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";
import type { DemandeConge } from "@/types";
import { ResumeDemande } from "./liste-demandes";
import { StatutDemande, SuiviSignatures } from "./statut-demande";

type Message = { ok: boolean; texte: string };

/**
 * Demandes qui attendent la signature du compte : « Accorder » passe au signataire suivant (ou crée la
 * saisie à la dernière étape), « Refuser » demande un motif. Le serveur revérifie qui peut signer.
 */
export function ValidationDemandes({ demandes }: { demandes: DemandeConge[] }) {
  const [enCours, demarrer] = useTransition();
  const [message, setMessage] = useState<Message | null>(null);
  const [aRefuser, setARefuser] = useState<DemandeConge | null>(null);
  const [erreurMotif, setErreurMotif] = useState<string>();

  const decider = ({ id, niveau }: DemandeConge, decision: "validee" | "refusee", motif: string | null) =>
    demarrer(async () => {
      const resultat = await deciderDemandeConge({ id, niveau, decision, motif });
      if (decision === "refusee" && !resultat.ok && resultat.message === textes.erreurs.motifVide) {
        setErreurMotif(resultat.message);
        return;
      }
      setMessage({ ok: resultat.ok, texte: resultat.message });
      setARefuser(null);
    });

  const ouvrirRefus = (demande: DemandeConge) => {
    setErreurMotif(undefined);
    setARefuser(demande);
  };

  return (
    <section className="flex flex-col gap-4" aria-labelledby="titre-validation">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 id="titre-validation" className="text-base font-semibold text-marine">{textes.titreListeValidation}</h2>
        <span className="rounded-md bg-surface px-2 py-0.5 text-sm font-medium tabular-nums text-texte-secondaire ring-1 ring-inset ring-bordure">{textes.total(demandes.length)}</span>
      </div>
      {message && (message.ok ? <MessageSucces message={message.texte} /> : <MessageErreur message={message.texte} />)}

      {demandes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-bordure bg-surface px-6 py-12 text-center shadow-carte">
          <span className="flex size-12 items-center justify-center rounded-xl bg-ciel text-primaire"><Inbox className="size-6" aria-hidden="true" /></span>
          <p className="text-base font-semibold text-texte">{textes.aucuneAValider}</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {demandes.map((demande) => (
            <li key={demande.id} className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <ResumeDemande demande={demande} />
                <StatutDemande demande={demande} />
              </div>
              <SuiviSignatures etapes={demande.etapes} />
              <div className="flex flex-wrap justify-end gap-2 border-t border-bordure pt-3">
                <Bouton variante="contour" disabled={enCours} onClick={() => ouvrirRefus(demande)} className="text-erreur">
                  <X className="size-4" aria-hidden="true" />
                  {textes.refuser}
                </Bouton>
                <Bouton disabled={enCours} onClick={() => decider(demande, "validee", null)}>
                  <Check className="size-4" aria-hidden="true" />
                  {enCours ? textes.enCours : textes.accorder}
                </Bouton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <FenetreModale ouverte={aRefuser !== null} onFermer={() => setARefuser(null)} titre={textes.titreRefus} libelleFermer={textes.fermer}>
        {aRefuser && (
          <form
            className="flex flex-col gap-5 px-5 py-5 sm:px-6"
            onSubmit={(evenement) => {
              evenement.preventDefault();
              const motif = new FormData(evenement.currentTarget).get("motif");
              decider(aRefuser, "refusee", typeof motif === "string" ? motif : null);
            }}
          >
            <ResumeDemande demande={aRefuser} />
            <ChampZoneTexte nom="motif" libelle={textes.motif} defaultValue="" maxLength={LONGUEUR_MAX_MOTIF_REFUS} erreur={erreurMotif} lignes={3} />
            <div className="flex flex-wrap justify-end gap-2">
              <Bouton variante="contour" onClick={() => setARefuser(null)}>{textes.annuler}</Bouton>
              <Bouton type="submit" disabled={enCours}>{enCours ? textes.enCours : textes.confirmerRefus}</Bouton>
            </div>
          </form>
        )}
      </FenetreModale>
    </section>
  );
}
