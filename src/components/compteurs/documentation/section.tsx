import type { ReactNode } from "react";

/** Partie de la documentation, reliée au sommaire par son identifiant. */
export function Section({ id, titre, children }: { id: string; titre: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="flex scroll-mt-24 flex-col gap-4 rounded-xl border border-bordure bg-surface p-4 shadow-carte sm:p-6">
      <h2 id={`${id}-titre`} className="text-xl font-bold text-marine">{titre}</h2>
      {children}
    </section>
  );
}

export const SousTitre = ({ children }: { children: ReactNode }) => <h3 className="mt-2 text-base font-semibold text-marine">{children}</h3>;

type Definition = { terme: string; texte: string; precision?: string };

/** Termes et explications, en deux colonnes à partir de la tablette. `estCode` : terme en chasse fixe. */
export function Definitions({ lignes, estCode = false }: { lignes: readonly Definition[]; estCode?: boolean }) {
  return (
    <dl className="divide-y divide-bordure rounded-lg border border-bordure">
      {lignes.map(({ terme, texte, precision }) => (
        <div key={terme} className="grid gap-x-4 gap-y-0.5 px-3.5 py-2.5 sm:grid-cols-[16rem_minmax(0,1fr)]">
          <dt className={estCode ? "break-words font-mono text-sm leading-6 text-primaire" : "text-base font-medium text-texte"}>{terme}</dt>
          <dd className="text-base text-texte">
            {precision && <span className="font-medium">{precision} : </span>}
            {texte}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Liste numérotée : étapes à suivre ou questions à poser. */
export function ListeNumerotee({ lignes }: { lignes: readonly string[] }) {
  return (
    <ol className="flex list-decimal flex-col gap-2 ps-6 text-base text-texte marker:font-semibold marker:text-primaire">
      {lignes.map((ligne) => (
        <li key={ligne} className="ps-1">{ligne}</li>
      ))}
    </ol>
  );
}
