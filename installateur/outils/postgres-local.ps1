# PostgreSQL installé sur ce PC par PS Time (choix « sur ce PC » de l'installateur).
# Données dans %ProgramData%\PS Time\postgresql, service Windows « PSTimePostgreSQL »
# (compte NETWORK SERVICE), écoute sur localhost seulement : la base n'est jamais ouverte au réseau.
# Chargé par installer.ps1 après fonctions.ps1.

$AttentePostgresSecondes = 60
# Nom canonique exigé par le gestionnaire de services, quelle que soit la langue de Windows : le nom traduit
# (« AUTORITE NT\SERVICE RÉSEAU ») est accepté à la création du service, mais son démarrage échoue.
$CompteServicePostgres = "NT AUTHORITY\NetworkService"
$AttenteRetraitServiceSecondes = 30
$LignesDiagnosticPostgres = 30
# Vrai dès que cette installation a créé le service : à défaire si elle échoue.
$script:PostgresCreeIci = $false

# Retire le service de PS Time (même si ses fichiers ont été supprimés) et attend qu'il ait disparu.
function Retirer-ServicePostgres {
  if (-not (Get-Service -Name $NomServicePostgres -ErrorAction SilentlyContinue)) { return }
  Arreter-Postgres
  & sc.exe delete $NomServicePostgres | Out-Null
  $fin = (Get-Date).AddSeconds($AttenteRetraitServiceSecondes)
  while ((Get-Service -Name $NomServicePostgres -ErrorAction SilentlyContinue) -and (Get-Date) -lt $fin) { Start-Sleep -Seconds 1 }
  if (Get-Service -Name $NomServicePostgres -ErrorAction SilentlyContinue) {
    throw "Le service $NomServicePostgres n'a pas pu être retiré : fermer la fenêtre Services de Windows (ou redémarrer le PC), puis relancer l'installation."
  }
}

# Service qui refuse de démarrer : la vraie raison est dans le journal de PostgreSQL (dossier log) ou
# dans les journaux de Windows. Recopiée dans installation.log avant que l'échec ne retire le dossier
# des données (aucun mot de passe : PostgreSQL n'en écrit pas dans ses journaux).
function Noter-EchecPostgres {
  $dernier = Get-ChildItem -Path (Join-Path $DossierPostgres "log") -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($dernier) {
    Noter "Journal de PostgreSQL ($($dernier.Name)) :"
    Get-Content -Path $dernier.FullName -Tail $LignesDiagnosticPostgres -ErrorAction SilentlyContinue | ForEach-Object { Noter "  $_" }
  }
  $depuis = (Get-Date).AddMinutes(-10)
  Get-WinEvent -FilterHashtable @{ LogName = "Application"; StartTime = $depuis } -MaxEvents 200 -ErrorAction SilentlyContinue |
    Where-Object { $_.ProviderName -match "PostgreSQL|$NomServicePostgres" -and $_.Level -le 3 } |
    Select-Object -First 10 | ForEach-Object { Noter "  Windows ($($_.ProviderName)) : $($_.Message)" }
  Get-WinEvent -FilterHashtable @{ LogName = "System"; ProviderName = "Service Control Manager"; StartTime = $depuis } -MaxEvents 50 -ErrorAction SilentlyContinue |
    Where-Object { $_.Message -match $NomServicePostgres } |
    Select-Object -First 5 | ForEach-Object { Noter "  Windows (services) : $($_.Message)" }
}

# Démarre le service ; en cas d'échec, note la raison puis arrête l'installation avec un message clair.
function Lancer-ServicePostgres {
  try {
    Start-Service -Name $NomServicePostgres -ErrorAction Stop
  } catch {
    Noter-EchecPostgres
    throw "PostgreSQL ne démarre pas (service $NomServicePostgres). La raison est notée dans $(Join-Path $DossierJournaux 'installation.log')."
  }
}

# Restes d'une installation qui a échoué (aucune configuration, donc aucune base utilisable) : le service
# est retiré et les données sont mises de côté, jamais effacées.
function Nettoyer-PostgresInacheve {
  if (Get-Service -Name $NomServicePostgres -ErrorAction SilentlyContinue) {
    Noter "Service $NomServicePostgres laissé par une installation inachevée : retiré."
    Retirer-ServicePostgres
  }
  if (Test-Path (Join-Path $DossierPostgres "PG_VERSION")) {
    $deCote = "$DossierPostgres-inacheve-$(Get-Date -Format 'yyyy-MM-dd-HHmmss')"
    Move-Item -Path $DossierPostgres -Destination $deCote
    Noter "Données d'une installation inachevée mises de côté dans $deCote."
  }
}

# Installation qui échoue : on défait ce qu'elle a créé, pour qu'un nouvel essai reparte de zéro.
function Annuler-PostgresLocal {
  if (-not $script:PostgresCreeIci) { return }
  Retirer-ServicePostgres
  Remove-Item -Path $DossierPostgres -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item -Path (Join-Path $DossierConfig "postgres-administrateur.txt") -Force -ErrorAction SilentlyContinue
  Noter "PostgreSQL installé par cet essai retiré."
}

# Initialise la base de données de PostgreSQL et la lance en service sur le port choisi dans l'assistant ;
# mot de passe du superutilisateur « postgres » : celui saisi, sinon aléatoire. Renvoie le port et le mot
# de passe, gardés dans config\postgres-administrateur.txt (administrateurs seulement).
function Installer-PostgresLocal([int]$Port, [string]$MotDePasseChoisi) {
  if (-not (Port-EstLibre $Port)) { throw "Le port $Port est déjà utilisé sur ce PC : relancer l'installation avec un autre port." }
  $script:PostgresCreeIci = $true
  $port = $Port
  $motDePasse = if ($MotDePasseChoisi) { $MotDePasseChoisi } else { Nouveau-Secret }
  New-Item -ItemType Directory -Force $DossierPostgres | Out-Null

  # Mot de passe passé par un fichier temporaire protégé, jamais sur la ligne de commande.
  $fichierMotDePasse = Join-Path $DossierConfig "postgres-initialisation.tmp"
  # UTF-8 sans BOM : un mot de passe choisi peut contenir des accents.
  [System.IO.File]::WriteAllText($fichierMotDePasse, $motDePasse, (New-Object System.Text.UTF8Encoding $false))
  Proteger-Fichier $fichierMotDePasse -SansService
  try {
    Noter "Initialisation de PostgreSQL (port $port)..."
    Executer (Join-Path $BinPostgres "initdb.exe") @(
      "--pgdata=$DossierPostgres", "--username=postgres", "--pwfile=$fichierMotDePasse",
      "--encoding=UTF8", "--locale-provider=builtin", "--builtin-locale=C.UTF-8", "--auth=scram-sha-256")
  } finally {
    Remove-Item $fichierMotDePasse -Force -ErrorAction SilentlyContinue
  }

  Add-Content -Path (Join-Path $DossierPostgres "postgresql.conf") -Encoding ASCII -Value @(
    "", "# PS Time : base locale seulement", "listen_addresses = 'localhost'", "port = $port",
    "timezone = 'UTC'", "log_timezone = 'UTC'",
    "# Journal (diagnostic) : dossier log, un fichier par jour de la semaine",
    "logging_collector = on", "log_directory = 'log'", "log_filename = 'postgresql-%a.log'",
    "log_truncate_on_rotation = on", "log_rotation_size = 0")

  # Le service tourne avec NETWORK SERVICE, qui doit pouvoir écrire dans ses données.
  & icacls.exe $DossierPostgres /grant "${SidServiceReseau}:(OI)(CI)M" /T /Q | Out-Null
  Executer (Join-Path $BinPostgres "pg_ctl.exe") @(
    "register", "-N", $NomServicePostgres, "-U", $CompteServicePostgres, "-D", $DossierPostgres, "-S", "auto")
  Lancer-ServicePostgres

  $fin = (Get-Date).AddSeconds($AttentePostgresSecondes)
  do {
    Start-Sleep -Seconds 1
    & (Join-Path $BinPostgres "pg_isready.exe") -h localhost -p $port -q
  } while ($LASTEXITCODE -ne 0 -and (Get-Date) -lt $fin)
  if ($LASTEXITCODE -ne 0) {
    Noter-EchecPostgres
    throw "PostgreSQL ne répond pas. La raison est notée dans $(Join-Path $DossierJournaux 'installation.log')."
  }

  $fichierAdministrateur = Join-Path $DossierConfig "postgres-administrateur.txt"
  Set-Content -Path $fichierAdministrateur -Encoding UTF8 -Value @(
    "Superutilisateur PostgreSQL de PS Time (DBeaver, maintenance). Ne pas transmettre.",
    "Hôte : localhost", "Port : $port", "Compte : postgres", "Mot de passe : $motDePasse")
  Proteger-Fichier $fichierAdministrateur -SansService
  Noter "PostgreSQL démarré (service $NomServicePostgres)."
  return @{ Port = $port; MotDePasse = $motDePasse }
}

# Service retiré par une désinstallation (données gardées) : réinscrit à la réinstallation.
function Demarrer-PostgresLocal {
  if (-not (Get-Service -Name $NomServicePostgres -ErrorAction SilentlyContinue)) {
    Executer (Join-Path $BinPostgres "pg_ctl.exe") @(
      "register", "-N", $NomServicePostgres, "-U", $CompteServicePostgres, "-D", $DossierPostgres, "-S", "auto")
  }
  Lancer-ServicePostgres
}

function Desinstaller-PostgresLocal {
  Retirer-ServicePostgres
}
