# Adresse IP du PC suivie automatiquement, lancé par la tâche « PS Time Adresse » (compte SYSTEM) au
# démarrage du PC et à chaque connexion à un réseau (Wi-Fi, câble, nouvelle adresse donnée par la box).
# Si une adresse actuelle du PC manque dans le certificat HTTPS, un nouveau certificat est signé par
# l'autorité de l'installation et le site PS Time redémarre : PS Time s'ouvre à la nouvelle adresse sans
# rien saisir. Le service des pointages n'est pas arrêté. Journal : journaux\installation.log.
$ErrorActionPreference = "Stop"
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
. (Join-Path $PSScriptRoot "fonctions.ps1")
. (Join-Path $PSScriptRoot "certificat.ps1")

# Arrête le site seulement (serveur.mjs et le serveur Next.js qu'il a lancé), puis le relance.
function Redemarrer-Site {
  Stop-ScheduledTask -TaskName $NomTache -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($App, [StringComparison]::OrdinalIgnoreCase) -and
      $_.CommandLine -notmatch 'pointages' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-ScheduledTask -TaskName $NomTache
}

try {
  if (-not (Test-Path $FichierConfig)) { exit 0 }
  $configuration = Lire-Configuration
  $motDePasse = $configuration["PS_TIME_CERTIFICAT_MOT_DE_PASSE"]
  $manquantes = @(Adresses-HorsCertificat $configuration["PS_TIME_CERTIFICAT"] $motDePasse)
  if ($manquantes.Count -eq 0) { exit 0 }
  Noter "Adresse du PC : nouveau certificat HTTPS ($($manquantes -join ', '))."
  $adresseInstallee = ([Uri]$configuration["BETTER_AUTH_URL"]).Host
  Creer-Certificat $adresseInstallee $motDePasse | Out-Null
  Redemarrer-Site
  Noter "PS Time redémarré : ouvert aussi à $((Adresses-DuPC) -join ', ')."
  exit 0
} catch {
  Noter "ERREUR (adresse du PC) : $($_.Exception.Message)"
  exit 1
}
