# Crée les images de l'assistant d'installation aux couleurs de PS Time, à partir de
# public\icones\icone-512.png : grande image (pages d'accueil et de fin) sur fond marine,
# petite image (en-tête des autres pages), et l'œil qui affiche ou masque un mot de passe.
# Une taille par échelle d'affichage (100 % à 200 %).
# À relancer seulement si le logo ou les couleurs changent : les PNG produits sont dans Git.
# Usage : powershell -NoProfile -ExecutionPolicy Bypass -File installateur\images\creer-images.ps1

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$Racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Logo = [System.Drawing.Image]::FromFile((Join-Path $Racine "public\icones\icone-512.png"))
# Couleurs du thème Bleu PS Time (src\app\globals.css) : marine, accent, ciel.
$Marine = [System.Drawing.ColorTranslator]::FromHtml("#0a2463")
$Accent = [System.Drawing.ColorTranslator]::FromHtml("#1aa3e8")
$TexteClair = [System.Drawing.ColorTranslator]::FromHtml("#dbe7f7")
$Primaire = [System.Drawing.ColorTranslator]::FromHtml("#0b4fb3")
$Echelles = @(1, 1.25, 1.5, 1.75, 2)

# Œil (afficher le mot de passe), barré pour le masquer : traits de la couleur principale.
function Dessiner-Oeil([float]$Echelle, [bool]$EstBarre, [string]$Fichier) {
  $C = [int][math]::Round(20 * $Echelle)
  $Image, $Dessin = Nouveau-Dessin $C $C
  $Dessin.Clear([System.Drawing.Color]::Transparent)
  $Crayon = New-Object System.Drawing.Pen($Primaire, [float][math]::Max(1.5, 1.6 * $Echelle))
  $Crayon.StartCap = "Round"; $Crayon.EndCap = "Round"
  $Marge = 2 * $Echelle
  $Chemin = New-Object System.Drawing.Drawing2D.GraphicsPath
  $Chemin.AddBezier($Marge, $C / 2, $C * 0.3, $C * 0.18, $C * 0.7, $C * 0.18, $C - $Marge, $C / 2)
  $Chemin.AddBezier($C - $Marge, $C / 2, $C * 0.7, $C * 0.82, $C * 0.3, $C * 0.82, $Marge, $C / 2)
  $Dessin.DrawPath($Crayon, $Chemin)
  $Rayon = $C * 0.14
  $Dessin.DrawEllipse($Crayon, $C / 2 - $Rayon, $C / 2 - $Rayon, 2 * $Rayon, 2 * $Rayon)
  if ($EstBarre) { $Dessin.DrawLine($Crayon, $Marge + 1, $Marge + 1, $C - $Marge - 1, $C - $Marge - 1) }
  $Image.Save($Fichier, [System.Drawing.Imaging.ImageFormat]::Png)
  $Chemin.Dispose(); $Crayon.Dispose(); $Dessin.Dispose(); $Image.Dispose()
}

function Nouveau-Dessin([int]$Largeur, [int]$Hauteur) {
  $Image = New-Object System.Drawing.Bitmap($Largeur, $Hauteur, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $Dessin = [System.Drawing.Graphics]::FromImage($Image)
  $Dessin.SmoothingMode = "AntiAlias"
  $Dessin.InterpolationMode = "HighQualityBicubic"
  $Dessin.TextRenderingHint = "AntiAliasGridFit"
  return @($Image, $Dessin)
}

function Texte-Centre($Dessin, [string]$Texte, $Police, $Couleur, [int]$Largeur, [float]$Haut) {
  $Pinceau = New-Object System.Drawing.SolidBrush($Couleur)
  $Taille = $Dessin.MeasureString($Texte, $Police)
  $Dessin.DrawString($Texte, $Police, $Pinceau, [float](($Largeur - $Taille.Width) / 2), $Haut)
  $Pinceau.Dispose()
  return $Taille.Height
}

foreach ($Echelle in $Echelles) {
  $Suffixe = [int]($Echelle * 100)

  # Grande image : 164 x 314 à 100 %.
  $L = [int][math]::Round(164 * $Echelle); $H = [int][math]::Round(314 * $Echelle)
  $Image, $Dessin = Nouveau-Dessin $L $H
  $Dessin.Clear($Marine)
  $Cote = [int]($L * 0.72)
  $Haut = [int]($H * 0.2)
  $Dessin.DrawImage($Logo, [int](($L - $Cote) / 2), $Haut, $Cote, $Cote)
  $Haut += $Cote + [int](14 * $Echelle)
  $Titre = New-Object System.Drawing.Font("Segoe UI Semibold", [float](17 * $Echelle), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
  $Haut += (Texte-Centre $Dessin "PS Time" $Titre ([System.Drawing.Color]::White) $L $Haut)
  $Trait = New-Object System.Drawing.SolidBrush($Accent)
  $Dessin.FillRectangle($Trait, [int](($L - 32 * $Echelle) / 2), [int]($Haut + 4 * $Echelle), [int](32 * $Echelle), [int][math]::Max(2, 2 * $Echelle))
  $SousTitre = New-Object System.Drawing.Font("Segoe UI", [float](12 * $Echelle), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
  [void](Texte-Centre $Dessin "Gestion du temps" $SousTitre $TexteClair $L ($Haut + 12 * $Echelle))
  $Image.Save((Join-Path $PSScriptRoot "assistant-$Suffixe.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $Titre.Dispose(); $SousTitre.Dispose(); $Trait.Dispose(); $Dessin.Dispose(); $Image.Dispose()

  # Petite image : 55 x 55 à 100 %, logo seul sur fond transparent.
  $C = [int][math]::Round(55 * $Echelle)
  $Image, $Dessin = Nouveau-Dessin $C $C
  $Dessin.Clear([System.Drawing.Color]::Transparent)
  $Dessin.DrawImage($Logo, 0, 0, $C, $C)
  $Image.Save((Join-Path $PSScriptRoot "en-tete-$Suffixe.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $Dessin.Dispose(); $Image.Dispose()

  Dessiner-Oeil $Echelle $false (Join-Path $PSScriptRoot "oeil-$Suffixe.png")
  Dessiner-Oeil $Echelle $true (Join-Path $PSScriptRoot "oeil-barre-$Suffixe.png")
}
$Logo.Dispose()
Write-Output "Images créées dans $PSScriptRoot"
