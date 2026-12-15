import "server-only";

import { headers } from "next/headers";
import { adressesTelephone, type AdresseTelephone } from "@/lib/metier/acces-telephone";
import { creerQrCode, traceQr } from "@/lib/metier/qr-code";
import { adressesReseauLocal } from "@/lib/reseau-developpement";

/** Tracé SVG d'un QR code et nombre de cases de son côté. */
export type DessinQr = { trace: string; taille: number };
export type AccesTelephone = AdresseTelephone & { qrApplication: DessinQr; qrCertificat: DessinQr | null };

function dessiner(texte: string): DessinQr | null {
  const matrice = creerQrCode(texte);
  return matrice && { trace: traceQr(matrice), taille: matrice.length };
}

function portsInstallation(): { https: number; http: number } | null {
  const https = Number(process.env.PS_TIME_PORT_HTTPS);
  const http = Number(process.env.PS_TIME_PORT_HTTP);
  return https > 0 && http > 0 ? { https, http } : null;
}

/** Adresses de PS Time pour un téléphone, relues à chaque affichage (l'adresse du PC peut changer), avec leurs QR codes. */
export async function lireAccesTelephone(): Promise<AccesTelephone[]> {
  const entetes = await headers();
  const estDeveloppementHttps = process.env.NODE_ENV === "development" && entetes.get("x-forwarded-proto") === "https";
  return adressesTelephone({
    urlPublique: process.env.BETTER_AUTH_URL,
    origineDeveloppement: estDeveloppementHttps ? `https://${entetes.get("host")}` : null,
    adressesReseau: adressesReseauLocal(),
    ports: portsInstallation(),
  }).flatMap((adresse) => {
    const qrApplication = dessiner(adresse.application);
    return qrApplication ? [{ ...adresse, qrApplication, qrCertificat: adresse.certificat ? dessiner(adresse.certificat) : null }] : [];
  });
}
