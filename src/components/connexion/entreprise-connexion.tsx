import { LogoEntreprise } from "@/components/entreprise/logo-entreprise";
import { lireLogoAffiche } from "@/lib/donnees/entreprise";

/**
 * Logo de l'entreprise sur l'écran de connexion. Ordinateur : nom et logo en haut à droite de la
 * partie blanche, en miroir du logo PS Time. `compacte` (téléphone et tablette) : le logo seul, dans le
 * bandeau bleu, sur la même ligne que le logo PS Time. Rien sans logo.
 */
export async function EntrepriseConnexion({ compacte = false }: { compacte?: boolean }) {
  const logo = await lireLogoAffiche();
  if (!logo) return null;
  if (compacte) return <LogoEntreprise logo={logo} className="size-14 shrink-0 rounded-xl p-1.5" classeImage="size-full" />;
  return (
    <div data-entreprise="" className="absolute end-14 top-10 hidden items-center justify-end gap-3 lg:flex xl:top-12">
      <span className="min-w-0 truncate text-2xl font-bold tracking-tight text-marine" title={logo.nom}>{logo.nom}</span>
      <LogoEntreprise logo={logo} className="size-14 rounded-xl p-1.5 shadow-carte" classeImage="size-full" />
    </div>
  );
}
