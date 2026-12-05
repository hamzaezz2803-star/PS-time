# Configuration de PS Time après la copie des fichiers, lancée par PS-Time-Setup.exe (en administrateur).
#   installer.ps1 -Parametres <fichier.json> -Resultat <fichier.txt>
# Première installation : base de données, secrets, certificat HTTPS, pare-feu, démarrage automatique.
# Mise à jour (configuration déjà présente) : sauvegarde de la base, migrations, redémarrage.
# Paramètres (écrits par l'assistant) : modeBase (local | distant), hote, port, administrateur,
# motDePasseAdministrateur, ssl, nomBase, portLocal et motDePassePostgres (base sur ce PC), adresse,
# portHttps, portHttp. Journal : journaux\installation.log.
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

function Adresse-Base([string]$Hote, [int]$Port, [string]$Compte, [string]$MotDePasse, [string]$Base, [bool]$Ssl) {
  $adresse = "postgres://{0}:{1}@{2}:{3}/{4}" -f $Compte, [Uri]::EscapeDataString($MotDePasse), $Hote, $Port, $Base
  if ($Ssl) { $adresse += "?sslmode=require" }
  return $adresse
}

function Enregistrer-Tache {
  $action = New-ScheduledTaskAction -Execute $Node -Argument "`"$(Join-Path $App 'outils\serveur.mjs')`"" -WorkingDirectory $App
  $declencheur = New-ScheduledTaskTrigger -AtStartup
  $compte = New-ScheduledTaskPrincipal -UserId (Nom-Compte $SidServiceLocal) -LogonType ServiceAccount -RunLevel Limited
  $reglages = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName $NomTache -Action $action -Trigger $declencheur -Principal $compte -Settings $reglages -Force | Out-Null
  Start-ScheduledTask -TaskName $NomTache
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
  # Réseaux privés et d'entreprise seulement : jamais sur un réseau public (Wi-Fi de café...).
  New-NetFirewallRule -DisplayName "PS Time (HTTPS)" -Group $GroupePareFeu -Direction Inbound -Protocol TCP `
    -LocalPort $PortHttps -Action Allow -Profile Domain, Private | Out-Null
  New-NetFirewallRule -DisplayName "PS Time (HTTP, badgeuses)" -Group $GroupePareFeu -Direction Inbound -Protocol TCP `
    -LocalPort $PortHttp -Action Allow -Profile Domain, Private | Out-Null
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
  Enregistrer-Tache
  Noter "Démarrage de PS Time..."
  Attendre-Serveur

  $adresseHttp = if ($infos.PortHttp -eq 80) { "http://$($infos.Adresse)" } else { "http://$($infos.Adresse):$($infos.PortHttp)" }
  Set-Content -Path $Resultat -Encoding UTF8 -Value @(
    "Adresse de PS Time : https://$($infos.Adresse)$($infos.Suffixe)",
    "Badgeuses (serveur ADMS) : adresse $($infos.Adresse), port $($infos.PortHttp)",
    "Certificat à poser sur les téléphones : $adresseHttp/certificat-ps-time.crt")
  # Raccourci du menu Démarrer et du bureau (créé par PS-Time-Setup.exe vers ce fichier).
  Set-Content -Path (Join-Path $App "PS Time.url") -Encoding ASCII -Value @(
    "[InternetShortcut]", "URL=https://$($infos.Adresse)$($infos.Suffixe)")
  Noter "PS Time est prêt : https://$($infos.Adresse)$($infos.Suffixe)"
  exit 0
} catch {
  Noter "ERREUR : $($_.Exception.Message)"
  # Première installation avec la base sur ce PC : tout ce que cet essai a créé est retiré (service, base,
  # configuration, démarrage automatique), pour qu'un nouvel essai ne bute sur aucun reste.
  if (-not $estMiseAJour -and $script:PostgresCreeIci) {
    try {
      Arreter-Serveur
      Unregister-ScheduledTask -TaskName $NomTache -Confirm:$false -ErrorAction SilentlyContinue
      Annuler-PostgresLocal
      Remove-Item -Path $FichierConfig -Force -ErrorAction SilentlyContinue
    } catch {
      Noter "Retrait incomplet : $($_.Exception.Message)"
    }
  }
  Set-Content -Path $Resultat -Encoding UTF8 -Value @("ERREUR : $($_.Exception.Message)", "Journal : $DossierJournaux\installation.log")
  exit 1
}
