# Fonctions partagées par installer.ps1, arreter.ps1 et desinstaller.ps1 (PS Time installé sur Windows).
# Compatible Windows PowerShell 5.1 (présent sur tout Windows 10 et 11). Aucun secret n'est affiché.

$App = Split-Path -Parent $PSScriptRoot
$Donnees = Join-Path $env:ProgramData "PS Time"
$DossierConfig = Join-Path $Donnees "config"
$DossierJournaux = Join-Path $Donnees "journaux"
$DossierSauvegardes = Join-Path $Donnees "sauvegardes"
$DossierCertificats = Join-Path $Donnees "certificats"
$DossierPostgres = Join-Path $Donnees "postgresql"
$FichierConfig = Join-Path $DossierConfig "ps-time.env"
$Node = Join-Path $App "node\node.exe"
$BinPostgres = Join-Path $App "pgsql\bin"
$NomTache = "PS Time"
# Service de synchronisation des pointages : tâche séparée du site, qui continue si le site s'arrête.
$NomTachePointages = "PS Time Pointages"
# Suivi de l'adresse IP du PC (certificat HTTPS refait quand elle change) : compte SYSTEM.
$NomTacheAdresse = "PS Time Adresse"
$DossierPointagesParDefaut = Join-Path $Donnees "pointages"
$DossierEtatPointages = Join-Path $Donnees "service-pointages"
$NomServicePostgres = "PSTimePostgreSQL"
$GroupePareFeu = "PS Time"
$SujetAutorite = "PS Time - autorite locale"

# Comptes Windows par leur SID : les noms changent selon la langue de Windows.
$SidAdministrateurs = "*S-1-5-32-544"
$SidSysteme = "*S-1-5-18"
$SidServiceLocal = "*S-1-5-19"
$SidServiceReseau = "*S-1-5-20"
# OWNER RIGHTS : remplace les droits implicites du propriétaire d'un fichier (changer ses droits).
$SidDroitsProprietaire = "*S-1-3-4"

# Nom du compte dans la langue de Windows (« AUTORITE NTService réseau » en français).
function Nom-Compte([string]$Sid) {
  return (New-Object System.Security.Principal.SecurityIdentifier $Sid.TrimStart("*")).Translate([System.Security.Principal.NTAccount]).Value
}

function Noter([string]$Message) {
  New-Item -ItemType Directory -Force $DossierJournaux | Out-Null
  $ligne = "{0} {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $Message
  Add-Content -Path (Join-Path $DossierJournaux "installation.log") -Value $ligne -Encoding UTF8
  # Write-Host et non Write-Output : le message ne doit pas devenir la valeur renvoyée par une fonction.
  Write-Host $Message
}

function Nouveau-Secret([int]$Octets = 24) {
  $tampon = New-Object byte[] $Octets
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($tampon)
  return -join ($tampon | ForEach-Object { $_.ToString("x2") })
}

function Port-EstLibre([int]$Port) {
  return -not (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

# Le port souhaité s'il est libre, sinon le premier libre à partir du repli.
function Choisir-Port([int]$Souhaite, [int]$Repli) {
  if (Port-EstLibre $Souhaite) { return $Souhaite }
  for ($port = $Repli; $port -lt $Repli + 50; $port++) { if (Port-EstLibre $port) { return $port } }
  throw "Aucun port libre trouvé à partir de $Repli."
}

# Adresse IPv4 du PC sur le réseau local (carte qui porte la route par défaut).
function Adresse-Locale {
  $route = Get-NetRoute -DestinationPrefix "0.0.0.0/0" -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -First 1
  if ($route) {
    $ip = Get-NetIPAddress -InterfaceIndex $route.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($ip) { return $ip.IPAddress }
  }
  return "127.0.0.1"
}

# Lecture seule pour le service (LOCAL SERVICE), contrôle total pour les administrateurs et le système.
function Proteger-Fichier([string]$Chemin, [switch]$SansService) {
  $droits = @("/inheritance:r", "/grant:r", "${SidAdministrateurs}:F", "/grant:r", "${SidSysteme}:F")
  if (-not $SansService) { $droits += @("/grant:r", "${SidServiceLocal}:R") }
  & icacls.exe $Chemin @droits | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Impossible de protéger $Chemin." }
}

function Lire-Configuration {
  $valeurs = @{}
  foreach ($ligne in Get-Content $FichierConfig -Encoding UTF8) {
    if ($ligne -match '^\s*([A-Z0-9_]+)\s*=(.*)$') { $valeurs[$Matches[1]] = $Matches[2].Trim() }
  }
  return $valeurs
}

# Lance un programme ; sa sortie va au journal ; un code d'erreur arrête l'installation.
# (Windows PowerShell 5.1 change chaque ligne d'erreur d'un programme en exception si l'arrêt est demandé.)
function Executer([string]$Programme, [string[]]$Arguments = @(), [string]$Entree = $null) {
  $ErrorActionPreference = "Continue"
  if ($Entree) { $sortie = $Entree | & $Programme @Arguments 2>&1 } else { $sortie = & $Programme @Arguments 2>&1 }
  $code = $LASTEXITCODE
  foreach ($ligne in $sortie) { Noter "  $ligne" }
  if ($code -ne 0) {
    # La cause donnée par les outils de PS Time (« Échec : ... ») est montrée telle quelle à l'installateur.
    $cause = $sortie | ForEach-Object { "$_" } | Where-Object { $_ -like "Échec : *" } | Select-Object -Last 1
    if ($cause) { throw $cause }
    throw "Échec de $(Split-Path -Leaf $Programme) (code $code). Détail dans $DossierJournaux\installation.log."
  }
}

function Executer-Node([string]$Script, [string[]]$Arguments = @(), [string]$Entree = $null) {
  # Node écrit en UTF-8 : sans ce réglage, les accents de ses messages sont illisibles.
  $encodage = [Console]::OutputEncoding
  [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
  try {
    Executer $Node (@((Join-Path $App "outils\$Script")) + $Arguments) $Entree
  } finally {
    [Console]::OutputEncoding = $encodage
  }
}

function Arreter-Serveur {
  Stop-ScheduledTask -TaskName $NomTache -ErrorAction SilentlyContinue
  Stop-ScheduledTask -TaskName $NomTachePointages -ErrorAction SilentlyContinue
  # La tâche arrêtée, ses processus Node peuvent rester : on arrête ceux de ce dossier.
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($App, [StringComparison]::OrdinalIgnoreCase) } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

function Arreter-Postgres {
  $service = Get-Service -Name $NomServicePostgres -ErrorAction SilentlyContinue
  if ($service -and $service.Status -ne "Stopped") { Stop-Service -Name $NomServicePostgres -Force }
}
