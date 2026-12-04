# Arrête PS Time et sa base locale avant que PS-Time-Setup.exe remplace les fichiers (mise à jour) :
# un programme en cours d'exécution ne peut pas être remplacé. installer.ps1 les relance ensuite.
$ErrorActionPreference = "Continue"
. (Join-Path $PSScriptRoot "fonctions.ps1")
Arreter-Serveur
Arreter-Postgres
exit 0
