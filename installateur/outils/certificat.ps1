# Certificat HTTPS de l'installation, créé par les outils intégrés à Windows.
# Une autorité propre à ce PC signe le certificat du serveur, puis sa clé privée est supprimée :
# elle ne peut plus rien signer. Son certificat public (certificats\autorite.crt) est servi en HTTP
# sur /certificat-ps-time.crt pour être posé sur les téléphones (plus d'avertissement ensuite).
# Chargé par installer.ps1 après fonctions.ps1.

$DureeAutoriteAnnees = 10
# Les iPhone refusent un certificat de serveur valable plus de 825 jours.
$DureeCertificatJours = 820

function Creer-Certificat([string]$Adresse, [string]$MotDePasse) {
  New-Item -ItemType Directory -Force $DossierCertificats | Out-Null
  $noms = @("localhost", $env:COMPUTERNAME, "$($env:COMPUTERNAME).local") | Select-Object -Unique
  $adresses = @("127.0.0.1", "::1")
  if ($Adresse -match '^\d{1,3}(\.\d{1,3}){3}$') { $adresses += $Adresse } else { $noms += $Adresse }
  $nomsAlternatifs = (@($noms | ForEach-Object { "DNS=$_" }) + @($adresses | ForEach-Object { "IPAddress=$_" })) -join "&"

  $autorite = New-SelfSignedCertificate -Subject "CN=$SujetAutorite ($env:COMPUTERNAME)" `
    -KeyUsage CertSign, CRLSign, DigitalSignature -KeyUsageProperty Sign -KeyAlgorithm RSA -KeyLength 2048 `
    -HashAlgorithm SHA256 -TextExtension @("2.5.29.19={critical}{text}ca=1&pathlength=0") `
    -CertStoreLocation "Cert:\LocalMachine\My" -NotAfter (Get-Date).AddYears($DureeAutoriteAnnees)
  try {
    $serveur = New-SelfSignedCertificate -Subject "CN=$Adresse" -Signer $autorite -KeyAlgorithm RSA -KeyLength 2048 `
      -HashAlgorithm SHA256 -KeyExportPolicy Exportable -CertStoreLocation "Cert:\LocalMachine\My" `
      -TextExtension @("2.5.29.17={text}$nomsAlternatifs", "2.5.29.37={text}1.3.6.1.5.5.7.3.1") `
      -NotAfter (Get-Date).AddDays($DureeCertificatJours)

    $fichierAutorite = Join-Path $DossierCertificats "autorite.crt"
    Export-Certificate -Cert $autorite -FilePath $fichierAutorite -Type CERT | Out-Null
    # Ce PC fait confiance à son autorité : son navigateur ouvre PS Time sans avertissement.
    Import-Certificate -FilePath $fichierAutorite -CertStoreLocation "Cert:\LocalMachine\Root" | Out-Null

    $fichierServeur = Join-Path $DossierCertificats "serveur.pfx"
    $motDePasseSecurise = ConvertTo-SecureString $MotDePasse -AsPlainText -Force
    Export-PfxCertificate -Cert $serveur -FilePath $fichierServeur -Password $motDePasseSecurise -ChainOption BuildChain `
      -CryptoAlgorithmOption AES256_SHA256 | Out-Null
    Proteger-Fichier $fichierServeur
    Remove-Item "Cert:\LocalMachine\My\$($serveur.Thumbprint)" -DeleteKey
  } finally {
    Remove-Item "Cert:\LocalMachine\My\$($autorite.Thumbprint)" -DeleteKey -ErrorAction SilentlyContinue
  }
  Noter "Certificat HTTPS créé pour $(($noms + $adresses) -join ', ')."
  return @{ Pfx = $fichierServeur; Autorite = $fichierAutorite }
}

function Retirer-Autorite {
  Get-ChildItem "Cert:\LocalMachine\Root" | Where-Object { $_.Subject -like "CN=$SujetAutorite*" } |
    ForEach-Object { Remove-Item $_.PSPath }
}
