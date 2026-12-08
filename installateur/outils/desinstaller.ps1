# Désinstallation de PS Time, lancée par le désinstalleur Windows avant la suppression des fichiers.
# Retire le démarrage automatique, le service PostgreSQL, le pare-feu et le certificat de confiance.
# Les DONNÉES sont gardées dans %ProgramData%\PS Time (base, configuration, sauvegardes, fichiers des pointages, journaux) :
# une réinstallation les retrouve. Pour tout effacer, supprimer ce dossier à la main.
$ErrorActionPreference = "Continue"
. (Join-Path $PSScriptRoot "fonctions.ps1")
. (Join-Path $PSScriptRoot "postgres-local.ps1")
. (Join-Path $PSScriptRoot "certificat.ps1")

Noter "===== PS Time : désinstallation ====="
Arreter-Serveur
Unregister-ScheduledTask -TaskName $NomTache -Confirm:$false -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName $NomTachePointages -Confirm:$false -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName $NomTacheAdresse -Confirm:$false -ErrorAction SilentlyContinue
Desinstaller-PostgresLocal
Remove-NetFirewallRule -Group $GroupePareFeu -ErrorAction SilentlyContinue
Retirer-Autorite
Noter "PS Time est désinstallé. Données gardées dans $Donnees."
exit 0
