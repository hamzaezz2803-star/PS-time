# Fabrique PS-Time-Setup-<version>.exe (installateur Windows), sur le PC de développement :
#   .\installateur\construire.ps1
# Prérequis : npm install, Inno Setup 6.5 ou plus, pour les images PNG (winget install JRSoftware.InnoSetup), et l'archive officielle
# PostgreSQL pour Windows dans installateur\telechargements (voir installateur\README.md).
# Résultat : installateur\sortie\PS-Time-Setup-<version>.exe. Rien de ce dossier ne va dans Git.
#   -SansConstruction : réutilise la dernière construction de Next.js (assemblage seulement).
param([string]$ArchivePostgres = "postgresql-18.7-3-windows-x64-binaries.zip", [switch]$SansConstruction)

$ErrorActionPreference = "Stop"
$Projet = Split-Path -Parent $PSScriptRoot
$Installateur = $PSScriptRoot
$Sortie = Join-Path $Installateur "sortie"
$Paquet = Join-Path $Sortie "paquet"
$Telechargements = Join-Path $Installateur "telechargements"
$Version = (Get-Content (Join-Path $Projet "package.json") -Raw | ConvertFrom-Json).version

function Etape([string]$Message) { Write-Host "==> $Message" -ForegroundColor Cyan }

function Copier-Dossier([string]$Source, [string]$Destination) {
  # /MIR : copie exacte ; /NFL /NDL /NJH /NJS /NP : sans le détail de chaque fichier.
  & robocopy.exe $Source $Destination /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "Copie impossible : $Source" }
}

function Trouver-Iscc {
  $chemins = @(
    (Join-Path $env:LOCALAPPDATA "Programs\Inno Setup 6\ISCC.exe"),
    (Join-Path ${env:ProgramFiles(x86)} "Inno Setup 6\ISCC.exe"),
    (Join-Path $env:ProgramFiles "Inno Setup 6\ISCC.exe"))
  foreach ($chemin in $chemins) { if (Test-Path $chemin) { return $chemin } }
  throw "Inno Setup 6 introuvable : winget install JRSoftware.InnoSetup"
}

Set-Location $Projet
$iscc = Trouver-Iscc
$zipPostgres = Join-Path $Telechargements $ArchivePostgres
if (-not (Test-Path $zipPostgres)) { throw "Archive PostgreSQL manquante : $zipPostgres (voir installateur\README.md)." }

if (-not $SansConstruction) {
  Etape "Tests de la logique métier"
  & npm.cmd test
  if ($LASTEXITCODE -ne 0) { throw "Les tests échouent : installateur non construit." }
}

Etape "PostgreSQL (programmes seulement, sans pgAdmin ni StackBuilder)"
$extraction = Join-Path $Telechargements ([IO.Path]::GetFileNameWithoutExtension($ArchivePostgres))
if (-not (Test-Path (Join-Path $extraction "pgsql\bin\postgres.exe"))) {
  New-Item -ItemType Directory -Force $extraction | Out-Null
  & "$env:SystemRoot\System32\tar.exe" -xf $zipPostgres -C $extraction "pgsql/bin" "pgsql/lib" "pgsql/share" "pgsql/server_license.txt" "pgsql/commandlinetools_3rd_party_licenses.txt"
  if ($LASTEXITCODE -ne 0) { throw "Extraction de PostgreSQL impossible." }
}
$binPostgres = Join-Path $extraction "pgsql\bin"
New-Item -ItemType Directory -Force $Sortie | Out-Null

if (-not $SansConstruction) {
Etape "Construction de l'application (mode autonome, base vide temporaire)"
# Les pages préconstruites lisent la base (apparence, entreprise) : une base vide, créée pour
# l'occasion, garantit qu'aucune donnée du PC de développement n'est livrée au client.
$baseConstruction = Join-Path $Sortie "base-construction"
$portConstruction = 55432
if (Test-Path $baseConstruction) { Remove-Item $baseConstruction -Recurse -Force }
& (Join-Path $binPostgres "initdb.exe") "--pgdata=$baseConstruction" --username=construction --auth=trust --encoding=UTF8 --locale-provider=builtin --builtin-locale=C.UTF-8 | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Base temporaire impossible à créer." }
# Lancé à part : PostgreSQL garde ouverte la sortie de pg_ctl, qu'on attendrait sans fin.
Start-Process -FilePath (Join-Path $binPostgres "pg_ctl.exe") -WindowStyle Hidden -ArgumentList @(
  "start", "-D", "`"$baseConstruction`"", "-o", "`"-p $portConstruction -c listen_addresses=localhost`"",
  "-l", "`"$(Join-Path $Sortie 'base-construction.log')`"") | Out-Null
$fin = (Get-Date).AddSeconds(60)
do {
  Start-Sleep -Seconds 1
  & (Join-Path $binPostgres "pg_isready.exe") -h localhost -p $portConstruction -q
} while ($LASTEXITCODE -ne 0 -and (Get-Date) -lt $fin)
if ($LASTEXITCODE -ne 0) { throw "Base temporaire impossible à démarrer." }
try {
  & (Join-Path $binPostgres "createdb.exe") -h localhost -p $portConstruction -U construction construction
  $env:PS_TIME_PAQUET = "1"
  $env:DATABASE_URL = "postgres://construction@localhost:$portConstruction/construction"
  $env:DATABASE_URL_MIGRATIONS = $env:DATABASE_URL
  $env:BETTER_AUTH_SECRET = "construction-seulement-jamais-utilise-chez-un-client"
  $env:BETTER_AUTH_URL = "https://localhost"
  $env:BETTER_AUTH_TRUSTED_ORIGINS = ""
  & npm.cmd run db:migrer | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Migrations de la base temporaire en échec." }
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw "Échec de la construction de l'application." }
} finally {
  & (Join-Path $binPostgres "pg_ctl.exe") stop -D $baseConstruction -m fast | Out-Null
  Remove-Item $baseConstruction -Recurse -Force -ErrorAction SilentlyContinue
}
}

Etape "Assemblage du paquet"
if (Test-Path $Paquet) { Remove-Item $Paquet -Recurse -Force }
$app = Join-Path $Paquet "app"
Copier-Dossier (Join-Path $Projet ".next\standalone") $app
# Next.js crée des jonctions (liens absolus vers ce PC) : remplacées par de vraies copies.
Get-ChildItem (Join-Path $app ".next\node_modules") -Force -ErrorAction SilentlyContinue |
  Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint } | ForEach-Object {
    $cible = $_.Target | Select-Object -First 1
    $_.Delete()
    Copier-Dossier $cible $_.FullName
  }
# Jamais de sauvegarde, de secret ni de fichier .env du PC de développement dans le paquet.
Remove-Item (Join-Path $app "sauvegardes") -Recurse -Force -ErrorAction SilentlyContinue
$interdits = Get-ChildItem $app -Recurse -Force -Include ".env*", "*.dump" -ErrorAction SilentlyContinue
if ($interdits) { throw "Fichiers interdits dans le paquet : $($interdits.FullName -join ', ')" }
Copier-Dossier (Join-Path $Projet "public") (Join-Path $app "public")
Copier-Dossier (Join-Path $Projet ".next\static") (Join-Path $app ".next\static")
Copier-Dossier (Join-Path $Projet "base-de-donnees\migrations") (Join-Path $Paquet "migrations")
# Code source jamais livré : le code de l'application est déjà minifié par Next.js ; les cartes de
# correspondance (.map), qui mènent au code d'origine, sont retirées (celles des bibliothèques comprises).
Get-ChildItem $app -Recurse -Force -Filter "*.map" | Remove-Item -Force
$sources = Get-ChildItem $app -Recurse -Force -Include "*.ts", "*.tsx", "*.mts" -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -notmatch '\\node_modules\\' -and $_.Name -notmatch '\.d\.ts$' }
if ($sources) { throw "Code source dans le paquet : $($sources.FullName -join ', ')" }

$node = (Get-Command node.exe).Source
New-Item -ItemType Directory -Force (Join-Path $Paquet "node") | Out-Null
Copy-Item $node (Join-Path $Paquet "node\node.exe")
$licenceNode = Join-Path (Split-Path $node) "LICENSE"
$versionNode = (& $node --version)
if (Test-Path $licenceNode) {
  Copy-Item $licenceNode (Join-Path $Paquet "node\LICENSE")
} else {
  # L'installateur officiel de Node.js pour Windows ne pose pas ce fichier : renvoi vers le texte de la version.
  Set-Content -Path (Join-Path $Paquet "node\LICENSE.txt") -Encoding UTF8 -Value @(
    "Node.js $versionNode : licence MIT (et licences des composants inclus).",
    "Texte complet : https://github.com/nodejs/node/blob/$versionNode/LICENSE")
}

$outils = Join-Path $Paquet "outils"
New-Item -ItemType Directory -Force $outils | Out-Null
Get-ChildItem (Join-Path $Installateur "outils") -File | Where-Object { $_.Name -ne "base.mjs" } |
  ForEach-Object { Copy-Item $_.FullName $outils }
# base.mjs emporte pg et le migrateur de Drizzle (pas de node_modules à côté).
& (Join-Path $Projet "node_modules\.bin\esbuild.cmd") (Join-Path $Installateur "outils\base.mjs") --bundle `
  --platform=node --format=esm --target=node22 --minify --external:pg-native --external:cloudflare:sockets `
  "--banner:js=import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" `
  "--outfile=$(Join-Path $outils 'base.mjs')" --log-level=warning
if ($LASTEXITCODE -ne 0) { throw "Échec de l'empaquetage de base.mjs." }
# Service des pointages : même code que l'application (src/lib), sans Next.js ; react-server rend
# « server-only » inerte hors de Next.js.
& (Join-Path $Projet "node_modules\.bin\esbuild.cmd") (Join-Path $Projet "scripts\service-pointages.mts") --bundle `
  --platform=node --format=esm --target=node22 --minify --conditions=react-server --external:pg-native --external:cloudflare:sockets `
  "--banner:js=import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" `
  "--outfile=$(Join-Path $outils 'service-pointages.mjs')" --log-level=warning
if ($LASTEXITCODE -ne 0) { throw "Échec de l'empaquetage du service des pointages." }

Copier-Dossier (Join-Path $extraction "pgsql") (Join-Path $Paquet "pgsql")

Etape "Installateur PS-Time-Setup-$Version.exe"
& $iscc "/DVersion=$Version" "/DPaquet=$Paquet" "/O$Sortie" "/Q" (Join-Path $Installateur "ps-time.iss")
if ($LASTEXITCODE -ne 0) { throw "Échec d'Inno Setup." }
Write-Host "Prêt : $(Join-Path $Sortie "PS-Time-Setup-$Version.exe")" -ForegroundColor Green
