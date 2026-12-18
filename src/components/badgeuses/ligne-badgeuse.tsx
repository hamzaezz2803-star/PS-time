import type { ReactNode } from "react";
import {
  Clock,
  Fingerprint,
  KeyRound,
  ScanFace,
  Pencil,
  ShieldAlert,
  Trash2,
  TriangleAlert,
  Unplug,
  Wifi,
} from "lucide-react";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { Pastille } from "@/components/ui/pastille";
import { formaterDate, formaterHeure } from "@/lib/formats";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import { cn } from "@/lib/utils";
import type { BadgeuseConnue } from "@/types";

const { connues: textes, liste, statuts } = TEXTES_APPAREILS;
const CELLULE = "whitespace-nowrap px-2 py-2";

export const quand = (iso: string) =>
  textes.quand(formaterDate(new Date(iso)), formaterHeure(new Date(iso)));

/** Une badgeuse reliée : identité, adresse, état, contenu et commandes en attente. */
export function LigneBadgeuse({
  badgeuse,
  caseACocher,
  estChoisie,
  onModifier,
  onSupprimer,
}: {
  badgeuse: BadgeuseConnue;
  caseACocher: (nom: string) => ReactNode;
  estChoisie: boolean;
  onModifier: () => void;
  onSupprimer: () => void;
}) {
  const modele = badgeuse.modele ?? liste.sansNom;
  const nom = badgeuse.libelle ?? modele;
  const nomComplet = `${nom} (${badgeuse.numeroSerie})`;
  return (
    <tr
      className={cn(
        "transition-colors duration-150",
        estChoisie ? "bg-ciel" : "hover:bg-fond",
      )}
    >
      <td className="ps-2">{caseACocher(nomComplet)}</td>
      <th
        scope="row"
        className={cn(CELLULE, "text-start font-semibold text-marine")}
      >
        <span className="flex items-start gap-3">
          <IconeStatut badgeuse={badgeuse} />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              {badgeuse.code && (
                <span className="rounded bg-canevas px-1.5 py-0.5 font-mono text-sm">
                  {badgeuse.code}
                </span>
              )}
              {nom}
            </span>
            <span className="block text-sm font-normal text-texte-secondaire">
              {[
                TEXTES_APPAREILS.marques[badgeuse.marque],
                badgeuse.libelle && modele,
                badgeuse.version,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {/* N° de série complet au survol : ceux des Hikvision font plus de 40 caractères. */}
            <span
              className="block max-w-60 truncate font-mono text-xs font-normal tabular-nums text-texte-secondaire"
              title={badgeuse.numeroSerie}
            >
              {badgeuse.numeroSerie}
            </span>
          </span>
        </span>
      </th>
      <td
        className={cn(
          CELLULE,
          badgeuse.zone ? "text-texte" : "text-texte-secondaire",
        )}
      >
        {badgeuse.zone ?? textes.fiche.aucuneZone}
      </td>
      <td className={CELLULE}>
        <span className="block font-mono tabular-nums text-texte">
          {badgeuse.adresse}
        </span>
        <ChangementAdresse changement={badgeuse.changementAdresse} />
      </td>
      <td className={CELLULE}>
        <span className="flex flex-col items-start gap-1">
          <EtatBadgeuse badgeuse={badgeuse} />
          <EtatIdentifiants etat={badgeuse.etatIdentifiants} />
        </span>
      </td>
      <td className={cn(CELLULE, "tabular-nums")}>
        <Moment libelle={textes.contact} iso={badgeuse.dernierContactLe} />
        <Moment libelle={textes.pointage} iso={badgeuse.dernierPassageLe} />
      </td>
      <Memoire badgeuse={badgeuse} />
      <td className={CELLULE}>
        {badgeuse.commandesEnAttente > 0 ? (
          <Pastille ton="info" Icone={Clock}>
            {badgeuse.commandesEnAttente}
            <span className="sr-only">{textes.enAttente}</span>
          </Pastille>
        ) : (
          <span className="tabular-nums text-texte-secondaire">0</span>
        )}
      </td>
      {/* Toujours visible sur ordinateur, même si le tableau défile. */}
      <td
        className={cn(
          CELLULE,
          "md:sticky md:end-0 md:shadow-[-1px_0_0_var(--color-bordure)]",
          estChoisie ? "bg-ciel" : "bg-surface",
        )}
      >
        <span className="flex justify-end gap-1">
          <BoutonIcone
            libelle={textes.fiche.modifier(nomComplet)}
            Icone={Pencil}
            onClick={onModifier}
          />
          <BoutonIcone
            libelle={textes.supprimerUne(nomComplet)}
            Icone={Trash2}
            onClick={onSupprimer}
            estDanger
          />
        </span>
      </td>
    </tr>
  );
}

/**
 * Repère visuel en tête de ligne : vert en ligne, rouge hors ligne ou identifiants refusés, orange
 * à autoriser ou identifiants à saisir. Décoratif : l'état est écrit dans la colonne État.
 */
function IconeStatut({ badgeuse }: { badgeuse: BadgeuseConnue }) {
  const ton =
    !badgeuse.estAutorisee || badgeuse.etatIdentifiants === "a_saisir"
      ? "bg-attention/10 text-attention ring-attention/30"
      : !badgeuse.estEnLigne || badgeuse.etatIdentifiants === "refuses"
        ? "bg-erreur/10 text-erreur ring-erreur/30"
        : "bg-succes/10 text-succes ring-succes/30";
  const Icone = badgeuse.marque === "hikvision" ? ScanFace : Fingerprint;
  return (
    <span
      className={cn(
        "relative mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset",
        ton,
      )}
      aria-hidden="true"
    >
      <Icone className="size-5" />
      <span className="absolute -end-0.5 -top-0.5 size-2.5 rounded-full bg-current ring-2 ring-surface" />
    </span>
  );
}

export function EtatBadgeuse({ badgeuse }: { badgeuse: BadgeuseConnue }) {
  if (!badgeuse.estAutorisee) {
    return (
      <Pastille ton="attention" Icone={ShieldAlert}>
        {textes.aAutoriser}
      </Pastille>
    );
  }
  return (
    <Pastille
      ton={badgeuse.estEnLigne ? "succes" : "erreur"}
      Icone={badgeuse.estEnLigne ? Wifi : Unplug}
    >
      {badgeuse.estEnLigne ? statuts.en_ligne : textes.horsLigne}
    </Pastille>
  );
}

/** Une Hikvision ne se relève qu'avec ses identifiants : à saisir dans la fiche, ou refusés par l'appareil. */
function EtatIdentifiants({
  etat,
}: {
  etat: BadgeuseConnue["etatIdentifiants"];
}) {
  if (etat !== "a_saisir" && etat !== "refuses") return null;
  return (
    <Pastille
      ton={etat === "refuses" ? "erreur" : "attention"}
      Icone={KeyRound}
    >
      {etat === "refuses"
        ? textes.identifiantsRefuses
        : textes.identifiantsASaisir}
    </Pastille>
  );
}

function ChangementAdresse({
  changement,
}: {
  changement: BadgeuseConnue["changementAdresse"];
}) {
  if (!changement) return null;
  const estEchec = changement.statut === "echec";
  const Icone = estEchec ? TriangleAlert : Clock;
  return (
    <span
      className={cn(
        "mt-0.5 flex items-center gap-1 text-sm tabular-nums",
        estEchec ? "text-erreur" : "text-texte-secondaire",
      )}
    >
      <Icone className="size-3.5" aria-hidden="true" />
      {estEchec
        ? textes.adresse.echec(changement.adresse)
        : textes.adresse.enAttente(changement.adresse)}
    </span>
  );
}

/** « Contact 12:17 · ven. 18 déc. » : libellé, heure, date. */
function Moment({ libelle, iso }: { libelle: string; iso: string | null }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="w-16 shrink-0 text-xs text-texte-secondaire">
        {libelle}
      </span>
      {iso ? (
        <span>
          <span className="font-medium text-texte">
            {formaterHeure(new Date(iso))}
          </span>{" "}
          <span className="text-texte-secondaire">
            {formaterDate(new Date(iso))}
          </span>
        </span>
      ) : (
        <span className="text-texte-secondaire">{textes.aucunPassage}</span>
      )}
    </span>
  );
}

/** Personnes, empreintes et badges lus dans la badgeuse ; « Non lu » tant qu'elle n'a pas été relue. */
function Memoire({ badgeuse }: { badgeuse: BadgeuseConnue }) {
  const { nombrePersonnes, nombreEmpreintes, nombreBadges } = badgeuse;
  if (
    nombrePersonnes === null &&
    nombreEmpreintes === null &&
    nombreBadges === null
  )
    return (
      <td className={cn(CELLULE, "text-texte-secondaire")}>{liste.nonLu}</td>
    );
  const lignes = [
    nombrePersonnes !== null && textes.memoire.personnes(nombrePersonnes),
    nombreEmpreintes !== null && textes.memoire.empreintes(nombreEmpreintes),
    nombreBadges !== null && textes.memoire.badges(nombreBadges),
  ].filter(Boolean);
  return (
    <td className={cn(CELLULE, "tabular-nums text-texte")}>
      {lignes.map((ligne) => (
        <span key={String(ligne)} className="block">
          {ligne}
        </span>
      ))}
    </td>
  );
}
