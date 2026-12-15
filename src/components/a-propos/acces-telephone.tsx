"use client";

import { useState } from "react";
import { Smartphone, Wifi } from "lucide-react";
import { ChampSelection } from "@/components/ui/champ-selection";
import { Pastille } from "@/components/ui/pastille";
import type { AccesTelephone as Acces, DessinQr } from "@/lib/donnees/acces-telephone";
import { TEXTES_A_PROPOS } from "@/lib/textes/a-propos";
import { cn } from "@/lib/utils";

const textes = TEXTES_A_PROPOS.telephone;
/** Marge blanche exigée autour d'un QR code, en cases. */
const MARGE_QR = 4;

/** Toujours noir sur blanc, même en thème sombre : sinon l'appareil photo ne le lit pas. */
function QrCode({ dessin, adresse }: { dessin: DessinQr; adresse: string }) {
  const cote = dessin.taille + 2 * MARGE_QR;
  return (
    <svg
      viewBox={`${-MARGE_QR} ${-MARGE_QR} ${cote} ${cote}`}
      role="img"
      aria-label={textes.altQr(adresse)}
      shapeRendering="crispEdges"
      className="size-48 shrink-0 rounded-lg bg-white ring-1 ring-bordure"
    >
      <path d={dessin.trace} className="fill-black" />
    </svg>
  );
}

type ProprietesEtape = { numero: number | null; titre: string; precision?: string; dessin: DessinQr; adresse: string };

/** Un QR code et son adresse ; seul (`numero` vide), le texte passe à côté du code dès la tablette. */
function Etape({ numero, titre, precision, dessin, adresse }: ProprietesEtape) {
  return (
    <li className={cn("flex min-w-0 flex-1 flex-col items-center gap-4 rounded-xl bg-fond p-5 ring-1 ring-bordure", numero === null && "justify-center sm:flex-row sm:gap-6")}>
      <QrCode dessin={dessin} adresse={adresse} />
      <div className={cn("flex min-w-0 flex-col items-center gap-2 text-center", numero === null && "sm:items-start sm:text-start")}>
        <h3 className="flex items-center gap-2 text-base font-semibold text-marine">
          {numero !== null && (
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-bandeau text-sm font-bold tabular-nums text-white">{numero}</span>
          )}
          {titre}
        </h3>
        <a href={adresse} className="inline-flex min-h-11 items-center text-sm font-medium wrap-anywhere text-primaire underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primaire">
          {adresse}
        </a>
        {precision && <Pastille ton="neutre">{precision}</Pastille>}
      </div>
    </li>
  );
}

/** QR codes à lire avec l'appareil photo du téléphone : le certificat de l'installation s'il en faut un, puis PS Time. */
export function AccesTelephone({ acces }: { acces: Acces[] }) {
  const [hote, setHote] = useState(acces[0]?.hote);
  const choisi = acces.find((adresse) => adresse.hote === hote) ?? acces[0];

  return (
    <section className="flex min-w-0 flex-col gap-5 p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-lg font-bold text-marine">
          <Smartphone className="size-5 text-primaire" aria-hidden="true" />
          {textes.titre}
        </h2>
        {choisi?.estReseauLocal && <Pastille Icone={Wifi}>{textes.reseau}</Pastille>}
      </div>
      {choisi ? (
        <>
          {acces.length > 1 && (
            <ChampSelection
              nom="adresse"
              libelle={textes.adresse}
              value={choisi.hote}
              onChange={(evenement) => setHote(evenement.target.value)}
              options={acces.map((adresse) => ({ valeur: adresse.hote, libelle: adresse.hote }))}
            />
          )}
          <ol className="flex flex-1 flex-col gap-4 sm:flex-row">
            {choisi.certificat && choisi.qrCertificat && (
              <Etape numero={1} titre={textes.certificat} precision={textes.premiereFois} dessin={choisi.qrCertificat} adresse={choisi.certificat} />
            )}
            <Etape numero={choisi.qrCertificat ? 2 : null} titre={textes.ouvrir} dessin={choisi.qrApplication} adresse={choisi.application} />
          </ol>
        </>
      ) : (
        <p className="text-base text-texte-secondaire">{textes.indisponible}</p>
      )}
    </section>
  );
}
