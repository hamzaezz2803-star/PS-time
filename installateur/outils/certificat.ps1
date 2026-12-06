# Certificat HTTPS de l'installation, créé par les outils intégrés à Windows.
# Une autorité propre à ce PC signe le certificat du serveur. Sa clé privée reste dans le magasin de
# l'ordinateur, NON exportable (administrateurs et système seulement) : quand l'adresse IP du PC change,
# la tâche « PS Time Adresse » (adresse.ps1) signe un nouveau certificat sans que les téléphones aient
# à reposer l'autorité. Son certificat public (certificats\autorite.crt) est servi en HTTP sur
# /certificat-ps-time.crt pour être posé sur les téléphones.
# Chargé après fonctions.ps1.

$DureeAutoriteAnnees = 10
# Les iPhone refusent un certificat de serveur valable plus de 825 jours.
$DureeCertificatJours = 820

# Adresses IPv4 actuelles de ce PC (Wi-Fi, câble, VPN), sans 127.x ni les adresses automatiques 169.254.x.
function Adresses-DuPC {
  return @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
      Where-Object { $_.IPAddress -notmatch '^(127|169\.254)\.' } |
      ForEach-Object { $_.IPAddress } | Sort-Object -Unique)
}

function Noms-Certificat([string]$Adresse) {
  $noms = @("localhost", $env:COMPUTERNAME, "$($env:COMPUTERNAME).local")
  $adresses = @("127.0.0.1", "::1") + (Adresses-DuPC)
  if ($Adresse -match '^\d{1,3}(\.\d{1,3}){3}$') { $adresses += $Adresse } elseif ($Adresse) { $noms += $Adresse }
  return @{ Noms = @($noms | Select-Object -Unique); Adresses = @($adresses | Select-Object -Unique) }
}

# Autorité gardée de l'installation (avec sa clé), sinon une nouvelle, posée dans les autorités de confiance.
function Obtenir-Autorite {
  $autorite = Get-ChildItem "Cert:\LocalMachine\My" | Where-Object { $_.Subject -like "CN=$SujetAutorite*" -and $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date).AddDays(30) } |
    Sort-Object NotAfter -Descending | Select-Object -First 1
  if ($autorite) { return $autorite }
  $autorite = New-SelfSignedCertificate -Subject "CN=$SujetAutorite ($env:COMPUTERNAME)" `
    -KeyUsage CertSign, CRLSign, DigitalSignature -KeyUsageProperty Sign -KeyAlgorithm RSA -KeyLength 2048 `
    -HashAlgorithm SHA256 -TextExtension @("2.5.29.19={critical}{text}ca=1&pathlength=0") -KeyExportPolicy NonExportable `
    -CertStoreLocation "Cert:\LocalMachine\My" -NotAfter (Get-Date).AddYears($DureeAutoriteAnnees)
  New-Item -ItemType Directory -Force $DossierCertificats | Out-Null
  $fichierAutorite = Join-Path $DossierCertificats "autorite.crt"
  Export-Certificate -Cert $autorite -FilePath $fichierAutorite -Type CERT | Out-Null
  # Ce PC fait confiance à son autorité : son navigateur ouvre PS Time sans avertissement.
  Import-Certificate -FilePath $fichierAutorite -CertStoreLocation "Cert:\LocalMachine\Root" | Out-Null
  Noter "Nouvelle autorité de certificat : la reposer sur les téléphones (/certificat-ps-time.crt)."
  return $autorite
}

# Signe le certificat du serveur pour toutes les adresses actuelles du PC et l'écrit dans serveur.pfx.
function Creer-Certificat([string]$Adresse, [string]$MotDePasse) {
  New-Item -ItemType Directory -Force $DossierCertificats | Out-Null
  $autorite = Obtenir-Autorite
  $sujet = Noms-Certificat $Adresse
  $nomsAlternatifs = (@($sujet.Noms | ForEach-Object { "DNS=$_" }) + @($sujet.Adresses | ForEach-Object { "IPAddress=$_" })) -join "&"
  $nomPrincipal = if ($Adresse) { $Adresse } else { "localhost" }
  $serveur = New-SelfSignedCertificate -Subject "CN=$nomPrincipal" -Signer $autorite -KeyAlgorithm RSA -KeyLength 2048 `
    -HashAlgorithm SHA256 -KeyExportPolicy Exportable -CertStoreLocation "Cert:\LocalMachine\My" `
    -TextExtension @("2.5.29.17={text}$nomsAlternatifs", "2.5.29.37={text}1.3.6.1.5.5.7.3.1") `
    -NotAfter (Get-Date).AddDays($DureeCertificatJours)
  try {
    $fichierServeur = Join-Path $DossierCertificats "serveur.pfx"
    $motDePasseSecurise = ConvertTo-SecureString $MotDePasse -AsPlainText -Force
    Export-PfxCertificate -Cert $serveur -FilePath $fichierServeur -Password $motDePasseSecurise -ChainOption BuildChain `
      -CryptoAlgorithmOption AES256_SHA256 | Out-Null
    Proteger-Fichier $fichierServeur
  } finally {
    Remove-Item "Cert:\LocalMachine\My\$($serveur.Thumbprint)" -DeleteKey -ErrorAction SilentlyContinue
  }
  Noter "Certificat HTTPS créé pour $(($sujet.Noms + $sujet.Adresses) -join ', ')."
  return @{ Pfx = $fichierServeur; Autorite = (Join-Path $DossierCertificats "autorite.crt") }
}

# Adresses IP actuelles du PC absentes du certificat du serveur (vide : rien à refaire).
function Adresses-HorsCertificat([string]$Pfx, [string]$MotDePasse) {
  if (-not (Test-Path $Pfx)) { return @(Adresses-DuPC) }
  $certificat = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($Pfx, $MotDePasse)
  $extension = $certificat.Extensions | Where-Object { $_.Oid.Value -eq "2.5.29.17" } | Select-Object -First 1
  $texte = if ($extension) { $extension.Format($false) } else { "" }
  $expire = $certificat.NotAfter -lt (Get-Date).AddDays(30)
  $manquantes = @(Adresses-DuPC | Where-Object { $texte -notmatch "(^|[\s,=:])$([regex]::Escape($_))(\s|,|$)" })
  if ($expire -and $manquantes.Count -eq 0) { return @("expiration") }
  return $manquantes
}

function Retirer-Autorite {
  Get-ChildItem "Cert:\LocalMachine\Root" | Where-Object { $_.Subject -like "CN=$SujetAutorite*" } |
    ForEach-Object { Remove-Item $_.PSPath }
  # Autorité gardée pour signer un nouveau certificat : retirée avec sa clé.
  Get-ChildItem "Cert:\LocalMachine\My" | Where-Object { $_.Subject -like "CN=$SujetAutorite*" } |
    ForEach-Object { Remove-Item $_.PSPath -DeleteKey }
}
