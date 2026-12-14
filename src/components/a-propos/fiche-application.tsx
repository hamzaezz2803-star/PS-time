import Image from "next/image";
import { CalendarDays, CalendarHeart, FileBarChart, Fingerprint, Timer, type LucideIcon } from "lucide-react";
import { Cadran } from "@/components/connexion/cadran";
import { TEXTES_A_PROPOS as textes } from "@/lib/textes/a-propos";
import { TEXTES_APPLICATION } from "@/lib/textes/application";
import { TEXTES_CONNEXION } from "@/lib/textes/connexion";

const FONCTIONS: readonly { libelle: string; Icone: LucideIcon }[] = [
  { libelle: textes.listeFonctions.pointage, Icone: Fingerprint },
  { libelle: textes.listeFonctions.planning, Icone: CalendarDays },
  { libelle: textes.listeFonctions.conges, Icone: CalendarHeart },
  { libelle: textes.listeFonctions.compteurs, Icone: Timer },
  { libelle: textes.listeFonctions.etats, Icone: FileBarChart },
];

/** Bandeau d'identité, sur toute la largeur : logo, nom et version, puis l'entreprise ; cadran gradué en décor (signature PS Time). */
export function BandeauApplication({ version, entreprise }: { version: string; entreprise: string | null }) {
  return (
    <div className="relative flex flex-col gap-5 overflow-hidden bg-bandeau px-5 py-6 text-white sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <Cadran className="absolute -end-16 -top-24 size-72 opacity-90" />
      <div className="relative flex items-center gap-4">
        <Image src="/logo-ps-time.webp" alt={TEXTES_CONNEXION.altLogo} width={1155} height={1163} sizes="64px" className="size-16 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-2xl font-bold tracking-tight">{TEXTES_APPLICATION.nom}</h2>
          <p className="text-base font-medium tabular-nums text-white/85">{textes.version(version)}</p>
        </div>
      </div>
      {entreprise && (
        <div className="relative min-w-0 rounded-lg bg-bandeau px-4 py-2 ring-1 ring-white/20 sm:max-w-xs">
          <p className="text-sm text-white/85">{textes.entreprise}</p>
          <p className="truncate text-base font-semibold">{entreprise}</p>
        </div>
      )}
    </div>
  );
}

/** Ce que fait l'application : description et fonctions principales. */
export function FonctionsApplication() {
  return (
    <section className="flex flex-col gap-4 p-5 sm:p-8">
      <h2 className="text-lg font-bold text-marine">{textes.fonctions}</h2>
      <p className="text-base text-texte-secondaire">{TEXTES_APPLICATION.description}</p>
      <ul className="flex flex-col divide-y divide-bordure">
        {FONCTIONS.map(({ libelle, Icone }) => (
          <li key={libelle} className="flex items-center gap-3 py-2.5 text-base text-texte">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ciel text-primaire">
              <Icone className="size-5" aria-hidden="true" />
            </span>
            {libelle}
          </li>
        ))}
      </ul>
    </section>
  );
}
