import type { ReactNode } from "react";
import Image from "next/image";
import { LogOut } from "lucide-react";
import { deconnecter } from "@/lib/actions/deconnexion";
import { Bouton } from "@/components/ui/bouton";
import { TEXTES_CONNEXION } from "@/lib/textes/connexion";
import { TEXTES_ESPACE } from "@/lib/textes/espace";

/** Barre du haut des pages hors tableau de bord : logo, cloche (espace de l'employé) et déconnexion. */
export function EnTeteEspace({ cloche }: { cloche?: ReactNode }) {
  return (
    <header className="border-b border-bordure bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-3">
          <Image
            src="/logo-ps-time.webp"
            alt={TEXTES_CONNEXION.altLogo}
            width={1155}
            height={1163}
            sizes="44px"
            className="size-11"
          />
          <span className="hidden text-lg font-bold text-marine sm:inline">PS Time</span>
        </div>
        <div className="flex items-center gap-2">
          {cloche}
          <form action={deconnecter}>
            <Bouton type="submit" variante="contour" className="whitespace-nowrap">
              <LogOut className="size-5" aria-hidden="true" />
              {TEXTES_ESPACE.deconnexion}
            </Bouton>
          </form>
        </div>
      </div>
    </header>
  );
}
