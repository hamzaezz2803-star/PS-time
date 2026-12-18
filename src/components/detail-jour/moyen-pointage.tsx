import { CreditCard, Fingerprint, Hand, KeyRound, Monitor, MonitorCheck, ScanFace, Smartphone, Tablet, type LucideIcon } from "lucide-react";
import type { MoyenPointage } from "@/lib/constantes";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";

const { badgeuse, moyens } = TEXTES_DETAIL_JOUR.pointages;

export const ICONES_MOYEN: Record<MoyenPointage, LucideIcon> = { carte: CreditCard, empreinte: Fingerprint, mot_de_passe: KeyRound, visage: ScanFace };
const ICONES_APPAREIL: Record<string, LucideIcon> = { pc: Monitor, tablette: Tablet, telephone: Smartphone };

/** Icône de ce qui a servi à pointer : badgeuse, appareil de l'employé ou saisie à la main. */
export function iconeOrigine(source: string, appareil: string | null): LucideIcon {
  if (source === "manuel") return Hand;
  if (source === "distance") return ICONES_APPAREIL[appareil ?? ""] ?? Smartphone;
  return MonitorCheck;
}

/** Badgeuse et moyen utilisé, en une ligne avec leurs icônes ; la badgeuse seule s'il est inconnu. */
export function MoyenPointageBadgeuse({ moyen }: { moyen: string | null }) {
  const Icone = ICONES_MOYEN[moyen as MoyenPointage];
  return (
    <span className="flex max-w-full flex-wrap items-center gap-x-2 text-sm text-texte-secondaire">
      <span className="inline-flex items-center gap-1">
        <MonitorCheck className="size-3.5 shrink-0" aria-hidden="true" />
        {badgeuse}
      </span>
      {moyen && Icone && (
        <span className="inline-flex items-center gap-1 font-medium text-texte">
          <Icone className="size-3.5 shrink-0" aria-hidden="true" />
          {moyens[moyen]}
        </span>
      )}
    </span>
  );
}
