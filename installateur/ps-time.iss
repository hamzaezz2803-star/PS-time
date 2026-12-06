; PS-Time-Setup.exe : installateur Windows de PS Time (Inno Setup 6).
; Compilé par installateur\construire.ps1, qui fournit Version et Paquet (dossier assemblé).
; Après la copie des fichiers, outils\installer.ps1 configure tout (base, HTTPS, pare-feu, démarrage).

#ifndef Version
  #define Version "0.0.0"
#endif
#ifndef Paquet
  #error "Paquet manquant : lancer installateur\construire.ps1"
#endif

#define FichierConfiguration "{commonappdata}\PS Time\config\ps-time.env"
#define PowerShell "{sys}\WindowsPowerShell\v1.0\powershell.exe"

[Setup]
AppId={{6F1C2E7A-4B8D-4E2F-9A61-5D3C8B0E7F14}
AppName=PS Time
AppVersion={#Version}
AppPublisher=PS Time
DefaultDirName={autopf}\PS Time
DefaultGroupName=PS Time
DisableProgramGroupPage=yes
OutputBaseFilename=PS-Time-Setup-{#Version}
SetupIconFile=ps-time.ico
UninstallDisplayIcon={app}\ps-time.ico
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
CloseApplications=no

[Languages]
Name: "fr"; MessagesFile: "compiler:Languages\French.isl"

[InstallDelete]
; Une mise à jour remplace toute l'application (les anciens fichiers de pages ne servent plus).
Type: filesandordirs; Name: "{app}\app"

[Files]
Source: "{#Paquet}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion
Source: "ps-time.ico"; DestDir: "{app}"; Flags: ignoreversion

[Tasks]
Name: "bureau"; Description: "Créer un raccourci PS Time sur le Bureau"; GroupDescription: "Raccourcis :"

[Icons]
; « PS Time.url » (adresse choisie) est écrit par outils\installer.ps1.
Name: "{group}\PS Time"; Filename: "{app}\PS Time.url"; IconFilename: "{app}\ps-time.ico"
Name: "{commondesktop}\PS Time"; Filename: "{app}\PS Time.url"; IconFilename: "{app}\ps-time.ico"; Tasks: bureau
Name: "{group}\Journaux de PS Time"; Filename: "{commonappdata}\PS Time\journaux"

[Run]
; Case cochée sur la dernière page : PS Time s'ouvre dans le navigateur en cliquant sur « Terminer ».
Filename: "{app}\PS Time.url"; Description: "Ouvrir PS Time"; Flags: postinstall shellexec nowait skipifsilent; Check: ConfigurationReussie

[UninstallRun]
Filename: "{#PowerShell}"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\outils\desinstaller.ps1"""; Flags: runhidden waituntilterminated; RunOnceId: "DesinstallerPsTime"

[UninstallDelete]
Type: files; Name: "{app}\PS Time.url"

[Code]
var
  PageBase: TInputOptionWizardPage;
  PageLocale: TInputQueryWizardPage;
  PageServeur: TInputQueryWizardPage;
  CaseSsl: TNewCheckBox;
  PageAdresse: TInputQueryWizardPage;
  PageDossierPointages: TInputDirWizardPage;
  TexteResultat: String;
  EstConfigure: Boolean;

function EstMiseAJour: Boolean;
begin
  Result := FileExists(ExpandConstant('{#FichierConfiguration}'));
end;

// Dossier déjà configuré (mise à jour), sinon C:\PS Time\Pointages, facile à retrouver.
function DossierPointagesActuel: String;
var
  Lignes: TArrayOfString;
  I: Integer;
begin
  Result := ExpandConstant('{sd}\PS Time\Pointages');
  if LoadStringsFromFile(ExpandConstant('{#FichierConfiguration}'), Lignes) then
    for I := 0 to GetArrayLength(Lignes) - 1 do
      if Pos('PS_TIME_DOSSIER_POINTAGES=', Lignes[I]) = 1 then
        Result := Copy(Lignes[I], Length('PS_TIME_DOSSIER_POINTAGES=') + 1, MaxInt);
end;

// Ni racine d'un disque, ni dans le dossier de l'application, de Windows ou des programmes.
function EstDossierPointagesPermis(Dossier: String): Boolean;
var
  Complet: String;
begin
  Complet := RemoveBackslashUnlessRoot(ExpandFileName(Dossier));
  Result := (Length(Complet) > 3) and (Copy(Complet, 2, 2) = ':\') and
    (Pos(Lowercase(AddBackslash(ExpandConstant('{app}'))), Lowercase(AddBackslash(Complet))) <> 1) and
    (Pos(Lowercase(AddBackslash(ExpandConstant('{win}'))), Lowercase(AddBackslash(Complet))) <> 1) and
    (Pos(Lowercase(AddBackslash(ExpandConstant('{commonpf64}'))), Lowercase(AddBackslash(Complet))) <> 1) and
    (Pos(Lowercase(AddBackslash(ExpandConstant('{commonpf32}'))), Lowercase(AddBackslash(Complet))) <> 1);
end;

procedure InitializeWizard;
begin
  PageBase := CreateInputOptionPage(wpSelectDir, 'Base de données',
    'Où PS Time doit-il enregistrer ses données ?', '', True, False);
  PageBase.Add('Sur ce PC : PostgreSQL est installé avec PS Time (un seul poste)');
  PageBase.Add('Sur un serveur PostgreSQL existant (ce PC ou un autre serveur du réseau)');
  PageBase.SelectedValueIndex := 0;

  PageLocale := CreateInputQueryPage(PageBase.ID, 'Base de données sur ce PC',
    'Nom, port et mot de passe du compte postgres (administrateur de PostgreSQL).',
    'Mot de passe vide : un mot de passe aléatoire est créé. Dans tous les cas, il est noté dans C:ProgramDataPS Timeconfigpostgres-administrateur.txt (lisible par les administrateurs seulement).');
  PageLocale.Add('Nom de la base :', False);
  PageLocale.Add('Port :', False);
  PageLocale.Add('Mot de passe de postgres (12 caractères au moins) :', True);
  PageLocale.Add('Confirmation du mot de passe :', True);
  PageLocale.Values[0] := 'ps_time';
  PageLocale.Values[1] := '5432';

  PageServeur := CreateInputQueryPage(PageLocale.ID, 'Serveur PostgreSQL existant',
    'Compte administrateur du serveur : il sert seulement à créer la base et les comptes de PS Time.', '');
  PageServeur.Add('Adresse du serveur :', False);
  PageServeur.Add('Port :', False);
  PageServeur.Add('Compte administrateur :', False);
  PageServeur.Add('Mot de passe :', True);
  PageServeur.Add('Nom de la base à créer :', False);
  PageServeur.Values[0] := 'localhost';
  PageServeur.Values[1] := '5432';
  PageServeur.Values[2] := 'postgres';
  PageServeur.Values[4] := 'ps_time';
  CaseSsl := TNewCheckBox.Create(PageServeur);
  CaseSsl.Parent := PageServeur.Surface;
  CaseSsl.Top := PageServeur.Edits[4].Top + PageServeur.Edits[4].Height + ScaleY(16);
  CaseSsl.Width := PageServeur.SurfaceWidth;
  CaseSsl.Caption := 'Connexion chiffrée (SSL), obligatoire pour un serveur distant';

  PageAdresse := CreateInputQueryPage(PageServeur.ID, 'Adresse de PS Time',
    'Adresse par laquelle les PC, les téléphones et les badgeuses joindront PS Time.',
    'Laisser l''adresse vide pour prendre celle de ce PC sur le réseau local. Un port occupé est remplacé par un port libre.');
  PageAdresse.Add('Adresse (IP fixe ou nom) :', False);
  PageAdresse.Add('Port HTTPS (application) :', False);
  PageAdresse.Add('Port HTTP (badgeuses) :', False);
  PageAdresse.Values[1] := '443';
  PageAdresse.Values[2] := '80';

  PageDossierPointages := CreateInputDirPage(PageAdresse.ID, 'Fichiers des pointages',
    'Dossier où chaque passage sur une badgeuse est écrit dans un fichier texte par jour.',
    'Ces fichiers ne sont jamais modifiés ni supprimés, même si la base de données est arrêtée. ' +
    'Le dossier est réservé aux administrateurs de ce PC.', False, '');
  PageDossierPointages.Add('Dossier :');
  PageDossierPointages.Values[0] := DossierPointagesActuel;
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := False;
  if (PageID = PageBase.ID) or (PageID = PageAdresse.ID) then
    Result := EstMiseAJour
  else if PageID = PageLocale.ID then
    Result := EstMiseAJour or (PageBase.SelectedValueIndex <> 0)
  else if PageID = PageServeur.ID then
    Result := EstMiseAJour or (PageBase.SelectedValueIndex = 0);
end;

function EstPort(Texte: String): Boolean;
var
  Valeur: Integer;
begin
  Valeur := StrToIntDef(Texte, 0);
  Result := (Valeur >= 1) and (Valeur <= 65535);
end;

// Comme PostgreSQL l'accepte sans guillemets : minuscule ou _, puis minuscules, chiffres ou _ (63 au plus).
function EstNomBase(Nom: String): Boolean;
var
  I: Integer;
  C: Char;
begin
  Result := (Length(Nom) >= 1) and (Length(Nom) <= 63) and (Nom <> 'postgres') and
    (Nom <> 'template0') and (Nom <> 'template1');
  for I := 1 to Length(Nom) do
  begin
    C := Nom[I];
    if not (((C >= 'a') and (C <= 'z')) or (C = '_') or ((I > 1) and (C >= '0') and (C <= '9'))) then
      Result := False;
  end;
end;

// Port déjà utilisé sur ce PC (un autre PostgreSQL, par exemple).
function EstPortOccupe(Port: String): Boolean;
var
  Code: Integer;
begin
  Exec(ExpandConstant('{#PowerShell}'), '-NoProfile -Command "if (Get-NetTCPConnection -LocalPort ' + Port +
    ' -State Listen -ErrorAction SilentlyContinue) { exit 1 } else { exit 0 }"', '', SW_HIDE, ewWaitUntilTerminated, Code);
  Result := Code = 1;
end;

function MessageNomBase: String;
begin
  Result := 'Le nom de la base commence par une lettre minuscule ou _, puis lettres minuscules, chiffres ou _ ' +
    '(63 caractères au plus, ni postgres, ni template0, ni template1).';
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = PageLocale.ID then
  begin
    if not EstNomBase(Trim(PageLocale.Values[0])) then
    begin
      MsgBox(MessageNomBase, mbError, MB_OK);
      Result := False;
    end
    else if not EstPort(Trim(PageLocale.Values[1])) then
    begin
      MsgBox('Le port doit être un nombre de 1 à 65535.', mbError, MB_OK);
      Result := False;
    end
    else if EstPortOccupe(IntToStr(StrToIntDef(Trim(PageLocale.Values[1]), 0))) then
    begin
      MsgBox('Le port ' + Trim(PageLocale.Values[1]) + ' est déjà utilisé sur ce PC (un autre PostgreSQL ?). Choisissez-en un autre, par exemple 5433.', mbError, MB_OK);
      Result := False;
    end
    else if (PageLocale.Values[2] <> '') and (Length(PageLocale.Values[2]) < 12) then
    begin
      MsgBox('Le mot de passe doit faire 12 caractères au moins (ou rester vide pour un mot de passe aléatoire).', mbError, MB_OK);
      Result := False;
    end
    else if PageLocale.Values[2] <> PageLocale.Values[3] then
    begin
      MsgBox('Le mot de passe et sa confirmation sont différents.', mbError, MB_OK);
      Result := False;
    end;
  end
  else if CurPageID = PageServeur.ID then
  begin
    if (Trim(PageServeur.Values[0]) = '') or (Trim(PageServeur.Values[2]) = '') or (PageServeur.Values[3] = '') then
    begin
      MsgBox('Renseignez l''adresse, le compte et le mot de passe du serveur PostgreSQL.', mbError, MB_OK);
      Result := False;
    end
    else if not EstPort(PageServeur.Values[1]) then
    begin
      MsgBox('Le port du serveur PostgreSQL doit être un nombre de 1 à 65535.', mbError, MB_OK);
      Result := False;
    end
    else if not EstNomBase(Trim(PageServeur.Values[4])) then
    begin
      MsgBox(MessageNomBase, mbError, MB_OK);
      Result := False;
    end;
  end
  else if CurPageID = PageAdresse.ID then
  begin
    if not EstPort(PageAdresse.Values[1]) or not EstPort(PageAdresse.Values[2]) then
    begin
      MsgBox('Les ports doivent être des nombres de 1 à 65535.', mbError, MB_OK);
      Result := False;
    end;
  end
  else if CurPageID = PageDossierPointages.ID then
  begin
    if not EstDossierPointagesPermis(PageDossierPointages.Values[0]) then
    begin
      MsgBox('Choisissez un dossier complet, par exemple C:\PS Time\Pointages : ni la racine d''un disque, ' +
        'ni un dossier de Windows, de PS Time ou des programmes.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

// Mise à jour : PS Time et sa base locale sont arrêtés pour que leurs fichiers puissent être remplacés.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Code: Integer;
  Script: String;
begin
  Result := '';
  Script := ExpandConstant('{app}\outils\arreter.ps1');
  if EstMiseAJour and FileExists(Script) then
    Exec(ExpandConstant('{#PowerShell}'), '-NoProfile -ExecutionPolicy Bypass -File "' + Script + '"', '',
      SW_HIDE, ewWaitUntilTerminated, Code);
end;

function TexteJson(Texte: String): String;
begin
  StringChangeEx(Texte, '\', '\\', True);
  StringChangeEx(Texte, '"', '\"', True);
  Result := '"' + Texte + '"';
end;

function ParametresJson: String;
var
  Mode, Ssl, NomBase: String;
begin
  if PageBase.SelectedValueIndex = 0 then
  begin
    Mode := 'local';
    NomBase := Trim(PageLocale.Values[0]);
  end
  else
  begin
    Mode := 'distant';
    NomBase := Trim(PageServeur.Values[4]);
  end;
  if CaseSsl.Checked then Ssl := 'true' else Ssl := 'false';
  Result := '{"modeBase":' + TexteJson(Mode) +
    ',"hote":' + TexteJson(Trim(PageServeur.Values[0])) +
    ',"port":' + IntToStr(StrToIntDef(PageServeur.Values[1], 5432)) +
    ',"administrateur":' + TexteJson(Trim(PageServeur.Values[2])) +
    ',"motDePasseAdministrateur":' + TexteJson(PageServeur.Values[3]) +
    ',"ssl":' + Ssl +
    ',"nomBase":' + TexteJson(NomBase) +
    ',"portLocal":' + IntToStr(StrToIntDef(Trim(PageLocale.Values[1]), 5432)) +
    ',"motDePassePostgres":' + TexteJson(PageLocale.Values[2]) +
    ',"adresse":' + TexteJson(Trim(PageAdresse.Values[0])) +
    ',"portHttps":' + IntToStr(StrToIntDef(PageAdresse.Values[1], 443)) +
    ',"portHttp":' + IntToStr(StrToIntDef(PageAdresse.Values[2], 80)) +
    ',"dossierPointages":' + TexteJson(RemoveBackslashUnlessRoot(Trim(PageDossierPointages.Values[0]))) + '}';
end;

procedure Configurer;
var
  FichierParametres, FichierResultat, Arguments: String;
  Lignes, Parametres: TArrayOfString;
  Code, I: Integer;
begin
  FichierParametres := ExpandConstant('{tmp}\parametres.json');
  FichierResultat := ExpandConstant('{tmp}\resultat.txt');
  SetArrayLength(Parametres, 1);
  Parametres[0] := ParametresJson;
  SaveStringsToUTF8File(FichierParametres, Parametres, False);
  Arguments := '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\outils\installer.ps1') +
    '" -Parametres "' + FichierParametres + '" -Resultat "' + FichierResultat + '"';
  WizardForm.StatusLabel.Caption := 'Configuration de PS Time (base de données, HTTPS, démarrage)...';
  Exec(ExpandConstant('{#PowerShell}'), Arguments, '', SW_HIDE, ewWaitUntilTerminated, Code);
  DeleteFile(FichierParametres);

  TexteResultat := '';
  if LoadStringsFromFile(FichierResultat, Lignes) then
    for I := 0 to GetArrayLength(Lignes) - 1 do
      TexteResultat := TexteResultat + Lignes[I] + #13#10;
  EstConfigure := (Code = 0) and FileExists(ExpandConstant('{app}\PS Time.url'));
  if not EstConfigure then
  begin
    // Sans configuration, « PS Time.url » n'existe pas : ces raccourcis ne mèneraient nulle part.
    DeleteFile(ExpandConstant('{commondesktop}\PS Time.lnk'));
    DeleteFile(ExpandConstant('{group}\PS Time.lnk'));
  end;
  if Code <> 0 then
    MsgBox('La configuration de PS Time a échoué.' + #13#10#13#10 + TexteResultat, mbError, MB_OK);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then Configurer;
end;

// Pas de case « Ouvrir PS Time » si la configuration a échoué (l'adresse n'existe pas).
function ConfigurationReussie: Boolean;
begin
  Result := EstConfigure;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if (CurPageID = wpFinished) and (TexteResultat <> '') then
  begin
    WizardForm.FinishedLabel.Caption := TexteResultat + #13#10 +
      'Premier compte : identifiant pstime et mot de passe du jour, puis création du super administrateur.';
    // Texte plus long que celui d'origine : la case « Ouvrir PS Time » passe dessous.
    WizardForm.FinishedLabel.AdjustHeight;
    WizardForm.RunList.Top := WizardForm.FinishedLabel.Top + WizardForm.FinishedLabel.Height + ScaleY(12);
  end;
end;
