import { MessageErreur } from "@/components/ui/message-erreur";

/** Texte sur plusieurs lignes avec son libellé au-dessus et son erreur dessous (description...). */
export function ChampZoneTexte({
  nom,
  libelle,
  defaultValue,
  maxLength,
  erreur,
  lignes = 2,
}: {
  nom: string;
  libelle: string;
  defaultValue: string;
  maxLength: number;
  erreur?: string;
  lignes?: number;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={nom} className="text-sm font-medium text-texte">{libelle}</label>
      <textarea
        id={nom}
        name={nom}
        rows={lignes}
        maxLength={maxLength}
        defaultValue={defaultValue}
        aria-invalid={erreur ? true : undefined}
        className="w-full rounded-lg border border-bordure-champ bg-surface px-3.5 py-2.5 text-base text-texte focus-visible:border-primaire focus-visible:outline-2 focus-visible:outline-primaire"
      />
      <MessageErreur message={erreur} />
    </div>
  );
}
