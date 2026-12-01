import { CreditCard, Fingerprint, KeyRound, ScanLine, type LucideIcon } from "lucide-react";
import type { MoyenPointage } from "@/lib/constantes";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";

const { badgeuse, moyens } = TEXTES_DETAIL_JOUR.pointages;
const ICONES: Record<MoyenPointage, LucideIcon> = { carte: CreditCard, empreinte: Fingerprint, mot_de_passe: KeyRound };

/** « Badgeuse · Empreinte » avec l'icône du moyen utilisé ; « Badgeuse » seul s'il est inconnu. */
export function MoyenPointageBadgeuse({ moyen }: { moyen: string | null }) {
  const Icone = ICONES[moyen as MoyenPointage] ?? ScanLine;
  return (
    <span className="inline-flex max-w-full items-center gap-1 whitespace-nowrap text-sm text-texte-secondaire">
      <Icone className="size-3.5 shrink-0" aria-hidden="true" />
      {badgeuse}
      {moyen && <span className="truncate font-medium text-texte">· {moyens[moyen]}</span>}
    </span>
  );
}
