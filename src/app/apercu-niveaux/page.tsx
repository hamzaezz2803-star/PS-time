import { OngletsNiveaux } from "@/components/niveaux/onglets-niveaux";
const u = (id: string, code: string, nom: string, niveauId: string, parentId: string | null, responsableId: string | null, estActif = true) => ({ id, code, nom, niveauId, parentId, responsableId, estActif, siteId: null });
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl bg-fond p-4">
      <OngletsNiveaux
        unites={[u("1", "OCP", "OCP", "n1", null, "e1"), u("2", "DOSI", "DOSI", "n2", "1", "e2"), u("3", "DOSI-RES", "Service Réseau", "n4", "2", "e3"), u("4", "DOSI-APP", "Service Applications", "n4", "2", null), u("5", "DOSI-OLD", "Service Archives", "n4", "2", null, false)]}
        niveaux={["Organisme", "Direction", "Département", "Service"].map((nom, i) => ({ id: `n${i + 1}`, nom, ordre: i + 1, estActif: true, nombreUnites: [1, 1, 0, 3][i] }))}
        nombresEmployes={{ "1": 1, "2": 1, "3": 3, "4": 3 }}
        employes={[["e1", "Amina Filali", "T019"], ["e2", "Khalid Raji", "T020"], ["e3", "Samira Haddad", "T021"]].map(([id, nomComplet, matricule]) => ({ id, nomComplet, matricule, departementId: "1" }))}
        sites={[]}
      />
    </main>
  );
}
