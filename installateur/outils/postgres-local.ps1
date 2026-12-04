# PostgreSQL installé sur ce PC par PS Time (choix « sur ce PC » de l'installateur).
# Données dans %ProgramData%\PS Time\postgresql, service Windows « PSTimePostgreSQL »
# (compte NETWORK SERVICE), écoute sur localhost seulement : la base n'est jamais ouverte au réseau.
# Chargé par installer.ps1 après fonctions.ps1.

$ServeurPostgresParDefaut = 5432
$ServeurPostgresRepli = 5433
$AttentePostgresSecondes = 60

# Initialise la base de données de PostgreSQL et la lance en service ; renvoie le port et le mot de passe
# du superutilisateur « postgres » (gardé dans config\postgres-administrateur.txt, administrateurs seulement).
function Installer-PostgresLocal {
  if (Test-Path (Join-Path $DossierPostgres "PG_VERSION")) {
    throw "Une base PostgreSQL de PS Time existe déjà dans $DossierPostgres sans configuration : la déplacer avant de réinstaller."
  }
  $port = Choisir-Port $ServeurPostgresParDefaut $ServeurPostgresRepli
  $motDePasse = Nouveau-Secret
  New-Item -ItemType Directory -Force $DossierPostgres | Out-Null

  # Mot de passe passé par un fichier temporaire protégé, jamais sur la ligne de commande.
  $fichierMotDePasse = Join-Path $DossierConfig "postgres-initialisation.tmp"
  Set-Content -Path $fichierMotDePasse -Value $motDePasse -Encoding ASCII -NoNewline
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
    "timezone = 'UTC'", "log_timezone = 'UTC'")

  # Le service tourne avec NETWORK SERVICE, qui doit pouvoir écrire dans ses données.
  & icacls.exe $DossierPostgres /grant "${SidServiceReseau}:(OI)(CI)M" /T /Q | Out-Null
  Executer (Join-Path $BinPostgres "pg_ctl.exe") @(
    "register", "-N", $NomServicePostgres, "-U", "NT AUTHORITY\NetworkService", "-D", $DossierPostgres, "-S", "auto")
  Start-Service -Name $NomServicePostgres

  $fin = (Get-Date).AddSeconds($AttentePostgresSecondes)
  do {
    Start-Sleep -Seconds 1
    & (Join-Path $BinPostgres "pg_isready.exe") -h localhost -p $port -q
  } while ($LASTEXITCODE -ne 0 -and (Get-Date) -lt $fin)
  if ($LASTEXITCODE -ne 0) { throw "PostgreSQL ne démarre pas. Voir $DossierPostgres\log." }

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
      "register", "-N", $NomServicePostgres, "-U", (Nom-Compte $SidServiceReseau), "-D", $DossierPostgres, "-S", "auto")
  }
  Start-Service -Name $NomServicePostgres
}

function Desinstaller-PostgresLocal {
  if (-not (Get-Service -Name $NomServicePostgres -ErrorAction SilentlyContinue)) { return }
  Arreter-Postgres
  & (Join-Path $BinPostgres "pg_ctl.exe") unregister -N $NomServicePostgres | Out-Null
}
