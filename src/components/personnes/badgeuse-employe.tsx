import type { ReactNode } from "react";
import { CircleCheck, CircleMinus, Clock, Fingerprint, IdCard, LoaderCircle, RefreshCw, ScanFace, TriangleAlert } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { Pastille } from "@/components/ui/pastille";
import { DOIGTS, type Doigt } from "@/lib/constantes";
import { formaterDate, formaterHeure } from "@/lib/formats";
import { statutDoigt, type StatutDoigt } from "@/lib/metier/badgeuses/identifiants";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import type { EnrolementsEmploye } from "@/types";
import { nomDoigt } from "./nom-doigt";

const textes = TEXTES_PERSONNES.acces.enrolement;

const PASTILLES = {
  en_attente: { ton: "info", Icone: Clock },
  sur_badgeuse: { ton: "attention", Icone: Fingerprint },
  reussi: { ton: "succes", Icone: CircleCheck },
  echec: { ton: "erreur", Icone: TriangleAlert },
  absent: { ton: "neutre", Icone: CircleMinus },
} as const satisfies Record<StatutDoigt, { ton: string; Icone: unknown }>;

/** Ce qu'une badgeuse a en mémoire pour l'employé : son badge, puis chaque doigt choisi ou présent. */
export function BadgeuseEmploye({
  badgeuse,
  choisis,
  demandes,
  estOccupe,
  onEnregistrer,
  onRelire,
}: {
  badgeuse: EnrolementsEmploye["badgeuses"][number];
  choisis: readonly Doigt[];
  demandes: EnrolementsEmploye["doigts"];
  estOccupe: boolean;
  onEnregistrer: (doigt: Doigt) => void;
  onRelire: () => void;
}) {
  const estLue = badgeuse.lueLe !== null;
  const estHikvision = badgeuse.marque === "hikvision";
  // Hikvision : PS Time la lit lui-même (même sans appel récent), et les doigts s'y enregistrent sur l'appareil.
  const peutRelire = badgeuse.estEnLigne || estHikvision;
  const doigts = estHikvision ? [] : DOIGTS.filter((doigt) => choisis.includes(doigt) || badgeuse.doigts.includes(doigt));
  return (
    <section aria-label={badgeuse.nom} className="flex flex-col gap-2 rounded-lg border border-bordure p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-texte">
            {badgeuse.nom}
            {!badgeuse.estEnLigne && <span className="font-normal text-texte-secondaire"> · {textes.horsLigneCourt}</span>}
          </p>
          <p className="text-sm tabular-nums text-texte-secondaire" aria-live="polite">
            {badgeuse.lectureEnCours ? textes.lectureEnCours : badgeuse.lueLe ? textes.lueLe(formaterDate(new Date(badgeuse.lueLe)), formaterHeure(new Date(badgeuse.lueLe))) : textes.pasLue}
          </p>
        </div>
        <Bouton variante="contour" onClick={onRelire} disabled={estOccupe || !peutRelire || badgeuse.lectureEnCours}>
          {badgeuse.lectureEnCours ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
          {textes.relire}
        </Bouton>
      </div>
      <ul className="flex flex-col divide-y divide-bordure" aria-live="polite">
        <Ligne Icone={IdCard} libelle={textes.badge}>
          {(badgeuse.aBadge || estLue) && (
            <Pastille ton={badgeuse.aBadge ? "succes" : "neutre"} Icone={badgeuse.aBadge ? CircleCheck : CircleMinus}>
              {badgeuse.aBadge ? textes.badgePresent : textes.badgeAbsent}
            </Pastille>
          )}
        </Ligne>
        {estHikvision && (
          <Ligne Icone={ScanFace} libelle={textes.visage}>
            {(badgeuse.aVisage || estLue) && <Presence estPresent={badgeuse.aVisage} libellePresent={textes.badgePresent} libelleAbsent={textes.badgeAbsent} />}
          </Ligne>
        )}
        <Ligne Icone={Fingerprint} libelle={textes.empreintes}>
          {(badgeuse.nombreEmpreintes > 0 || estLue) && (
            <Presence estPresent={badgeuse.nombreEmpreintes > 0} libellePresent={textes.nombreEmpreintes(badgeuse.nombreEmpreintes)} libelleAbsent={textes.aucuneEmpreinte} />
          )}
        </Ligne>
        {doigts.map((doigt) => {
          const demande = demandes.find((ligne) => ligne.badgeuseId === badgeuse.id && ligne.doigt === doigt)?.statut;
          const statut = statutDoigt(badgeuse.doigts.includes(doigt), estLue, demande);
          return (
            <Ligne key={doigt} libelle={nomDoigt(doigt)}>
              {statut && (
                <Pastille ton={PASTILLES[statut].ton} Icone={PASTILLES[statut].Icone}>
                  {textes.statuts[statut]}
                </Pastille>
              )}
              {choisis.includes(doigt) && (
                <Bouton variante="contour" onClick={() => onEnregistrer(doigt)} disabled={estOccupe || !badgeuse.estEnLigne || statut === "en_attente" || statut === "sur_badgeuse"}>
                  <Fingerprint className="size-4" aria-hidden="true" />
                  {statut === "reussi" ? textes.refaire : textes.enregistrer}
                </Bouton>
              )}
            </Ligne>
          );
        })}
      </ul>
    </section>
  );
}

/** Présent (vert, coche) ou absent (neutre). */
function Presence({ estPresent, libellePresent, libelleAbsent }: { estPresent: boolean; libellePresent: string; libelleAbsent: string }) {
  return (
    <Pastille ton={estPresent ? "succes" : "neutre"} Icone={estPresent ? CircleCheck : CircleMinus}>
      {estPresent ? libellePresent : libelleAbsent}
    </Pastille>
  );
}

/** Une ligne : libellé à gauche (avec icône, ou en retrait pour un doigt), état à droite. */
function Ligne({ Icone, libelle, children }: { Icone?: typeof IdCard; libelle: string; children: ReactNode }) {
  return (
    <li className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2">
      <span className={Icone ? "flex items-center gap-2 text-base font-medium text-texte" : "ps-7 text-base text-texte"}>
        {Icone && <Icone className="size-5 text-texte-secondaire" aria-hidden="true" />}
        {libelle}
      </span>
      <span className="flex flex-wrap items-center gap-2">{children}</span>
    </li>
  );
}
