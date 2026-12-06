# Configuration de PS Time après la copie des fichiers, lancée par PS-Time-Setup.exe (en administrateur).
#   installer.ps1 -Parametres <fichier.json> -Resultat <fichier.txt>
# Première installation : base de données, secrets, certificat HTTPS, pare-feu, démarrage automatique.
# Mise à jour (configuration déjà présente) : sauvegarde de la base, migrations, redémarrage.
# Paramètres (écrits par l'assistant) : modeBase (local | distant), hote, port, administrateur,
# motDePasseAdministrateur, ssl, nomBase, portLocal et motDePassePostgres (base sur ce PC), adresse,
# portHttps, portHttp, dossierPointages. Journal : journaux\installation.log.
param(
  [Parameter(Mandatory = $true)][string]$Parametres,
  [Parameter(Mandatory = $true)][string]$Resultat
)

$ErrorActionPreference = "Stop"
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
. (Join-Path $PSScriptRoot "fonctions.ps1")
. (Join-Path $PSScriptRoot "postgres-local.ps1")
. (Join-Path $PSScriptRoot "certificat.ps1")

$NomBaseParDefaut = "ps_time"
$PortPostgresParDefaut = 5432
$PortInterne = 3100
$AttenteServeurSecondes = 120
$IntervalleSynchroParDefaut = 30

function Adresse-Base([string]$Hote, [int]$Port, [string]$Compte, [string]$MotDePasse, [string]$Base, [bool]$Ssl) {
  $adresse = "postgres://{0}:{1}@{2}:{3}/{4}" -f $Compte, [Uri]::EscapeDataString($MotDePasse), $Hote, $Port, $Base
  if ($Ssl) { $adresse += "?sslmode=require" }
  return $adresse
}

# Démarrage avec le PC, compte LOCAL SERVICE, relancée par Windows si elle s'arrête (le programme
# relance aussi lui-même ce qu'il lance : processus.mjs).
function Enregistrer-Tache([string]$Nom, [string]$Script) {
  $action = New-ScheduledTaskAction -Execute $Node -Argument "`"$(Join-Path $App "outils\$Script")`"" -WorkingDirectory $App
  $declencheur = New-ScheduledTaskTrigger -AtStartup
  $compte = New-ScheduledTaskPrincipal -UserId (Nom-Compte $SidServiceLocal) -LogonType ServiceAccount -RunLevel Limited
  $reglages = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName $Nom -Action $action -Trigger $declencheur -Principal $compte -Settings $reglages -Force | Out-Null
  Start-ScheduledTask -TaskName $Nom
}

# Adresse IP du PC suivie : au démarrage et à chaque connexion à un réseau (journal NetworkProfile,
# événement 10000, après 20 s pour laisser la box donner l'adresse). Compte SYSTEM : il faut la clé
# de l'autorité et le droit de relancer le site.
function Enregistrer-TacheAdresse {
  $powershell = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
  $action = New-ScheduledTaskAction -Execute $powershell -WorkingDirectory $App `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $App 'outils\adresse.ps1')`""
  $classe = Get-CimClass -ClassName MSFT_TaskEventTrigger -Namespace Root/Microsoft/Windows/TaskScheduler
  $reseau = New-CimInstance -CimClass $classe -ClientOnly
  $reseau.Enabled = $true
  $reseau.Delay = "PT20S"
  $reseau.Subscription = '<QueryList><Query Id="0" Path="Microsoft-Windows-NetworkProfile/Operational">' +
    '<Select Path="Microsoft-Windows-NetworkProfile/Operational">*[System[EventID=10000]]</Select></Query></QueryList>'
  $declencheurs = @((New-ScheduledTaskTrigger -AtStartup), $reseau)
  $compte = New-ScheduledTaskPrincipal -UserId (Nom-Compte $SidSysteme) -LogonType ServiceAccount -RunLevel Highest
  $reglages = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -MultipleInstances IgnoreNew `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName $NomTacheAdresse -Action $action -Trigger $declencheurs -Principal $compte -Settings $reglages -Force | Out-Null
}

# Fichiers des pointages (matricules et noms) : administrateurs seulement. Le service crée dossiers et
# fichiers et y AJOUTE des lignes, sans pouvoir ni réécrire ni supprimer. WA et WEA : Node les demande
# à l'ouverture en ajout. OWNER RIGHTS : le service, propriétaire des fichiers qu'il crée, ne peut pas
# changer leurs droits.
function Proteger-DossierPointages([string]$Dossier) {
  New-Item -ItemType Directory -Force $Dossier | Out-Null
  & icacls.exe $Dossier /inheritance:r /grant:r "${SidAdministrateurs}:(OI)(CI)F" /grant:r "${SidSysteme}:(OI)(CI)F" `
    /grant:r "${SidServiceLocal}:(CI)(RX,WD,AD)" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Impossible de protéger $Dossier." }
  & icacls.exe $Dossier /grant "${SidServiceLocal}:(OI)(IO)(R,AD,WA,WEA)" /grant "${SidDroitsProprietaire}:(OI)(CI)(RX)" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Impossible de protéger $Dossier." }
}

# Dossier choisi dans l'assistant : chemin complet, ni racine d'un disque, ni dans le dossier de
# l'application (remplacé à chaque mise à jour), ni dans Windows ou Program Files (droits redéfinis).
function Verifier-DossierPointages([string]$Dossier) {
  if ($Dossier -notmatch '^[A-Za-z]:\\') { throw "Dossier des pointages refusé : $Dossier." }
  $complet = [IO.Path]::GetFullPath($Dossier).TrimEnd("\")
  $interdits = @($App, $env:SystemRoot, $env:ProgramFiles, ${env:ProgramFiles(x86)}) | Where-Object { $_ } |
    ForEach-Object { $_.TrimEnd("\") }
  $estInterdit = $interdits | Where-Object { $complet -ieq $_ -or $complet.StartsWith("$_\", [StringComparison]::OrdinalIgnoreCase) }
  if ($complet.Length -le 3 -or $estInterdit) { throw "Dossier des pointages refusé : $Dossier." }
  return $complet
}

# Service des pointages : réglages manquants ajoutés à la configuration (première installation comme
# mise à jour, valeurs déjà présentes gardées), dossiers créés et protégés. Le dossier des fichiers
# texte vient de l'assistant ; changé lors d'une mise à jour, les anciens fichiers restent où ils sont.
function Preparer-Pointages([string]$DossierChoisi) {
  $configuration = Lire-Configuration
  if ($DossierChoisi) {
    $dossier = Verifier-DossierPointages $DossierChoisi
    if ($configuration["PS_TIME_DOSSIER_POINTAGES"] -and $configuration["PS_TIME_DOSSIER_POINTAGES"] -ne $dossier) {
      $lignes = Get-Content -Path $FichierConfig -Encoding UTF8 | Where-Object { $_ -notmatch '^PS_TIME_DOSSIER_POINTAGES=' }
      Set-Content -Path $FichierConfig -Encoding UTF8 -Value $lignes
      $configuration.Remove("PS_TIME_DOSSIER_POINTAGES")
    }
    if (-not $configuration.ContainsKey("PS_TIME_DOSSIER_POINTAGES")) {
      Add-Content -Path $FichierConfig -Encoding UTF8 -Value "PS_TIME_DOSSIER_POINTAGES=$dossier"
      $configuration["PS_TIME_DOSSIER_POINTAGES"] = $dossier
    }
  }
  $parDefaut = [ordered]@{
    "PS_TIME_SERVICE_POINTAGES"           = "1"
    "PS_TIME_INTERVALLE_SYNCHRO_SECONDES" = "$IntervalleSynchroParDefaut"
    "PS_TIME_DOSSIER_POINTAGES"           = $DossierPointagesParDefaut
    "PS_TIME_DOSSIER_ETAT_POINTAGES"      = $DossierEtatPointages
  }
  $ajouts = @(foreach ($cle in $parDefaut.Keys) {
      if (-not $configuration.ContainsKey($cle)) { $configuration[$cle] = $parDefaut[$cle]; "$cle=$($parDefaut[$cle])" }
    })
  if ($ajouts.Count -gt 0) { Add-Content -Path $FichierConfig -Encoding UTF8 -Value $ajouts }
  Proteger-DossierPointages $configuration["PS_TIME_DOSSIER_POINTAGES"]
  # État du service et copie locale des employés : administrateurs et service seulement.
  $etat = $configuration["PS_TIME_DOSSIER_ETAT_POINTAGES"]
  New-Item -ItemType Directory -Force $etat | Out-Null
  & icacls.exe $etat /inheritance:r /grant:r "${SidAdministrateurs}:(OI)(CI)F" /grant:r "${SidSysteme}:(OI)(CI)F" `
    /grant:r "${SidServiceLocal}:(OI)(CI)M" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Impossible de protéger $etat." }
  Noter "Pointages sauvegardés dans $($configuration['PS_TIME_DOSSIER_POINTAGES'])."
}

function Attendre-Serveur {
  $fin = (Get-Date).AddSeconds($AttenteServeurSecondes)
  while ((Get-Date) -lt $fin) {
    try {
      $reponse = Invoke-WebRequest -Uri "http://127.0.0.1:$PortInterne/connexion" -UseBasicParsing -TimeoutSec 5
      if ($reponse.StatusCode -eq 200) { return }
    } catch {
      Start-Sleep -Seconds 2
    }
  }
  throw "PS Time ne répond pas. Voir $DossierJournaux\serveur.log."
}

function Ouvrir-PareFeu([int]$PortHttps, [int]$PortHttp) {
  Remove-NetFirewallRule -Group $GroupePareFeu -ErrorAction SilentlyContinue
  # Réseaux privés et d'entreprise : ouverts.
  New-NetFirewallRule -DisplayName "PS Time (HTTPS)" -Group $GroupePareFeu -Direction Inbound -Protocol TCP `
    -LocalPort $PortHttps -Action Allow -Profile Domain, Private | Out-Null
  New-NetFirewallRule -DisplayName "PS Time (HTTP, badgeuses)" -Group $GroupePareFeu -Direction Inbound -Protocol TCP `
    -LocalPort $PortHttp -Action Allow -Profile Domain, Private | Out-Null
  # Réseau classé « Public » (un câble branché directement sur une badgeuse l'est souvent) : seulement
  # les appareils du même réseau local, jamais le reste d'un réseau public.
  New-NetFirewallRule -DisplayName "PS Time (HTTPS, réseau local)" -Group $GroupePareFeu -Direction Inbound -Protocol TCP `
    -LocalPort $PortHttps -Action Allow -Profile Public -RemoteAddress LocalSubnet | Out-Null
  New-NetFirewallRule -DisplayName "PS Time (HTTP, badgeuses, réseau local)" -Group $GroupePareFeu -Direction Inbound `
    -Protocol TCP -LocalPort $PortHttp -Action Allow -Profile Public -RemoteAddress LocalSubnet | Out-Null
}

# Cache des pages et des images de Next.js : seul endroit de l'application où le service (LOCAL SERVICE)
# peut écrire. Sans lui, chaque page et chaque image est recalculée à chaque ouverture.
function Preparer-Cache {
  foreach ($dossier in @((Join-Path $App "app\.next\cache"), (Join-Path $App "app\.next\server\route-cache"))) {
    New-Item -ItemType Directory -Force $dossier | Out-Null
    & icacls.exe $dossier /grant "${SidServiceLocal}:(OI)(CI)M" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Impossible de préparer le cache $dossier." }
  }
}

function Installer-Nouveau($p) {
  foreach ($dossier in @($DossierConfig, $DossierJournaux, $DossierSauvegardes, $DossierCertificats)) {
    New-Item -ItemType Directory -Force $dossier | Out-Null
  }
  Proteger-Fichier $DossierConfig
  # Le service écrit son journal ; les sauvegardes sont pour les administrateurs.
  & icacls.exe $DossierJournaux /grant "${SidServiceLocal}:(OI)(CI)M" | Out-Null
  & icacls.exe $DossierSauvegardes /grant "${SidServiceLocal}:(OI)(CI)M" | Out-Null
  Nettoyer-PostgresInacheve

  $NomBase = if ($p.nomBase) { [string]$p.nomBase } else { $NomBaseParDefaut }
  if ($NomBase -cnotmatch '^[a-z_][a-z0-9_]{0,62}$' -or $NomBase -in @("postgres", "template0", "template1")) {
    throw "Nom de base refusé : $NomBase."
  }
  if ($p.modeBase -eq "local") {
    $portLocal = if ([int]$p.portLocal -gt 0) { [int]$p.portLocal } else { $PortPostgresParDefaut }
    $postgres = Installer-PostgresLocal $portLocal ([string]$p.motDePassePostgres)
    $hote = "localhost"; $portBase = $postgres.Port; $compte = "postgres"; $motDePasseAdmin = $postgres.MotDePasse; $ssl = $false
  } else {
    $hote = $p.hote; $portBase = [int]$p.port; $compte = $p.administrateur; $motDePasseAdmin = $p.motDePasseAdministrateur
    $ssl = [bool]$p.ssl
  }

  $motDePasseApplication = Nouveau-Secret
  $motDePasseProprietaire = Nouveau-Secret
  $parametresBase = @{
    urlAdministrateur      = Adresse-Base $hote $portBase $compte $motDePasseAdmin "postgres" $ssl
    motDePasseApplication  = $motDePasseApplication
    motDePasseProprietaire = $motDePasseProprietaire
    base                   = $NomBase
  } | ConvertTo-Json -Compress
  Noter "Création de la base $NomBase sur ${hote}:$portBase..."
  Executer-Node "base.mjs" @("initialiser") $parametresBase

  $adresse = if ($p.adresse) { $p.adresse } else { Adresse-Locale }
  $portHttps = Choisir-Port ([int]$p.portHttps) 8443
  $portHttp = Choisir-Port ([int]$p.portHttp) 8080
  $suffixe = if ($portHttps -eq 443) { "" } else { ":$portHttps" }
  $motDePasseCertificat = Nouveau-Secret
  $certificat = Creer-Certificat $adresse $motDePasseCertificat
  $autresOrigines = @("localhost", $env:COMPUTERNAME, "$($env:COMPUTERNAME).local") | Where-Object { $_ -ne $adresse } |
    ForEach-Object { "https://$_$suffixe" }

  Set-Content -Path $FichierConfig -Encoding UTF8 -Value @(
    "# PS Time : configuration de cette installation (secrets). Ne jamais transmettre ni copier ailleurs.",
    "DATABASE_URL=$(Adresse-Base $hote $portBase 'ps_time_app' $motDePasseApplication $NomBase $ssl)",
    "DATABASE_URL_MIGRATIONS=$(Adresse-Base $hote $portBase 'ps_time_proprietaire' $motDePasseProprietaire $NomBase $ssl)",
    "BETTER_AUTH_SECRET=$(Nouveau-Secret 32)",
    "BETTER_AUTH_URL=https://$adresse$suffixe",
    "BETTER_AUTH_TRUSTED_ORIGINS=$($autresOrigines -join ',')",
    "DOSSIER_SAUVEGARDES=$DossierSauvegardes",
    "PS_TIME_MODE_BASE=$($p.modeBase)",
    "PS_TIME_PORT_INTERNE=$PortInterne",
    "PS_TIME_PORT_HTTPS=$portHttps",
    "PS_TIME_PORT_HTTP=$portHttp",
    "PS_TIME_CERTIFICAT=$($certificat.Pfx)",
    "PS_TIME_CERTIFICAT_MOT_DE_PASSE=$motDePasseCertificat",
    "PS_TIME_CERTIFICAT_PUBLIC=$($certificat.Autorite)")
  Proteger-Fichier $FichierConfig

  Ouvrir-PareFeu $portHttps $portHttp
  return @{ Adresse = $adresse; Suffixe = $suffixe; PortHttp = $portHttp }
}

function Mettre-AJour {
  $configuration = Lire-Configuration
  if ($configuration["PS_TIME_MODE_BASE"] -eq "local") { Demarrer-PostgresLocal }
  $fichier = Join-Path $DossierSauvegardes ("avant-mise-a-jour-{0}.dump" -f (Get-Date -Format "yyyy-MM-dd-HHmmss"))
  Noter "Sauvegarde de la base avant la mise à jour..."
  Executer-Node "base.mjs" @("sauvegarder", $fichier)
  Noter "Mise à jour de la base..."
  Executer-Node "base.mjs" @("migrer")
  $url = [Uri]$configuration["BETTER_AUTH_URL"]
  $suffixe = if ($url.Port -eq 443) { "" } else { ":$($url.Port)" }
  $portHttp = [int]$configuration["PS_TIME_PORT_HTTP"]
  # Retirés par une désinstallation précédente (données gardées) : remis en place.
  Ouvrir-PareFeu ([int]$configuration["PS_TIME_PORT_HTTPS"]) $portHttp
  Import-Certificate -FilePath $configuration["PS_TIME_CERTIFICAT_PUBLIC"] -CertStoreLocation "Cert:\LocalMachine\Root" | Out-Null
  return @{ Adresse = $url.Host; Suffixe = $suffixe; PortHttp = $portHttp }
}

try {
  $p = Get-Content $Parametres -Raw -Encoding UTF8 | ConvertFrom-Json
  Remove-Item $Parametres -Force
  $estMiseAJour = Test-Path $FichierConfig
  Noter ("===== PS Time : {0} =====" -f $(if ($estMiseAJour) { "mise à jour" } else { "installation" }))
  Arreter-Serveur
  $infos = if ($estMiseAJour) { Mettre-AJour } else { Installer-Nouveau $p }
  Preparer-Pointages ([string]$p.dossierPointages)
  Preparer-Cache
  Enregistrer-Tache $NomTache "serveur.mjs"
  Enregistrer-Tache $NomTachePointages "pointages.mjs"
  Enregistrer-TacheAdresse
  Noter "Démarrage de PS Time..."
  Attendre-Serveur
  # Mise à jour d'une installation dont le certificat ne couvre pas toutes les adresses actuelles.
  Start-ScheduledTask -TaskName $NomTacheAdresse

  $adresses = @(Adresses-DuPC)
  if ($adresses.Count -eq 0) { $adresses = @($infos.Adresse) }
  $principale = $adresses[0]
  $adresseHttp = if ($infos.PortHttp -eq 80) { "http://$principale" } else { "http://${principale}:$($infos.PortHttp)" }
  Set-Content -Path $Resultat -Encoding UTF8 -Value @(
    "Adresse de PS Time : $(($adresses | ForEach-Object { "https://$_$($infos.Suffixe)" }) -join ' ou ')",
    "Badgeuses (serveur ADMS) : adresse $($adresses -join ' ou '), port $($infos.PortHttp)",
    "Certificat à poser sur les téléphones : $adresseHttp/certificat-ps-time.crt",
    "Si l'adresse du PC change, PS Time la suit tout seul.")
  # Raccourci du menu Démarrer et du bureau (créé par PS-Time-Setup.exe vers ce fichier) : localhost,
  # toujours valable sur ce PC quelle que soit son adresse sur le réseau.
  Set-Content -Path (Join-Path $App "PS Time.url") -Encoding ASCII -Value @(
    "[InternetShortcut]", "URL=https://localhost$($infos.Suffixe)")
  Noter "PS Time est prêt : https://localhost$($infos.Suffixe) et $($adresses -join ', ')"
  exit 0
} catch {
  Noter "ERREUR : $($_.Exception.Message)"
  # Première installation avec la base sur ce PC : tout ce que cet essai a créé est retiré (service, base,
  # configuration, démarrage automatique), pour qu'un nouvel essai ne bute sur aucun reste.
  if (-not $estMiseAJour -and $script:PostgresCreeIci) {
    try {
      Arreter-Serveur
      Unregister-ScheduledTask -TaskName $NomTache -Confirm:$false -ErrorAction SilentlyContinue
      Unregister-ScheduledTask -TaskName $NomTachePointages -Confirm:$false -ErrorAction SilentlyContinue
      Unregister-ScheduledTask -TaskName $NomTacheAdresse -Confirm:$false -ErrorAction SilentlyContinue
      Annuler-PostgresLocal
      Remove-Item -Path $FichierConfig -Force -ErrorAction SilentlyContinue
    } catch {
      Noter "Retrait incomplet : $($_.Exception.Message)"
    }
  }
  Set-Content -Path $Resultat -Encoding UTF8 -Value @("ERREUR : $($_.Exception.Message)", "Journal : $DossierJournaux\installation.log")
  exit 1
}
