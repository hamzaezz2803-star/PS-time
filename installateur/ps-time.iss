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

[Icons]
Name: "{group}\PS Time"; Filename: "{app}\PS Time.url"; IconFilename: "{app}\ps-time.ico"
Name: "{commondesktop}\PS Time"; Filename: "{app}\PS Time.url"; IconFilename: "{app}\ps-time.ico"
Name: "{group}\Journaux de PS Time"; Filename: "{commonappdata}\PS Time\journaux"

[UninstallRun]
Filename: "{#PowerShell}"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\outils\desinstaller.ps1"""; Flags: runhidden waituntilterminated; RunOnceId: "DesinstallerPsTime"

[UninstallDelete]
Type: files; Name: "{app}\PS Time.url"

[Code]
var
  PageBase: TInputOptionWizardPage;
  PageServeur: TInputQueryWizardPage;
  CaseSsl: TNewCheckBox;
  PageAdresse: TInputQueryWizardPage;
  TexteResultat: String;

function EstMiseAJour: Boolean;
begin
  Result := FileExists(ExpandConstant('{#FichierConfiguration}'));
end;

procedure InitializeWizard;
begin
  PageBase := CreateInputOptionPage(wpSelectDir, 'Base de données',
    'Où PS Time doit-il enregistrer ses données ?', '', True, False);
  PageBase.Add('Sur ce PC : PostgreSQL est installé avec PS Time (un seul poste)');
  PageBase.Add('Sur un serveur PostgreSQL existant (ce PC ou un autre serveur du réseau)');
  PageBase.SelectedValueIndex := 0;

  PageServeur := CreateInputQueryPage(PageBase.ID, 'Serveur PostgreSQL existant',
    'Compte administrateur du serveur : il sert seulement à créer la base et les comptes de PS Time.', '');
  PageServeur.Add('Adresse du serveur :', False);
  PageServeur.Add('Port :', False);
  PageServeur.Add('Compte administrateur :', False);
  PageServeur.Add('Mot de passe :', True);
  PageServeur.Values[0] := 'localhost';
  PageServeur.Values[1] := '5432';
  PageServeur.Values[2] := 'postgres';
  CaseSsl := TNewCheckBox.Create(PageServeur);
  CaseSsl.Parent := PageServeur.Surface;
  CaseSsl.Top := PageServeur.Edits[3].Top + PageServeur.Edits[3].Height + ScaleY(16);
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
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := False;
  if (PageID = PageBase.ID) or (PageID = PageAdresse.ID) then
    Result := EstMiseAJour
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

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = PageServeur.ID then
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
    end;
  end
  else if CurPageID = PageAdresse.ID then
  begin
    if not EstPort(PageAdresse.Values[1]) or not EstPort(PageAdresse.Values[2]) then
    begin
      MsgBox('Les ports doivent être des nombres de 1 à 65535.', mbError, MB_OK);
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
  Mode, Ssl: String;
begin
  if PageBase.SelectedValueIndex = 0 then Mode := 'local' else Mode := 'distant';
  if CaseSsl.Checked then Ssl := 'true' else Ssl := 'false';
  Result := '{"modeBase":' + TexteJson(Mode) +
    ',"hote":' + TexteJson(Trim(PageServeur.Values[0])) +
    ',"port":' + IntToStr(StrToIntDef(PageServeur.Values[1], 5432)) +
    ',"administrateur":' + TexteJson(Trim(PageServeur.Values[2])) +
    ',"motDePasseAdministrateur":' + TexteJson(PageServeur.Values[3]) +
    ',"ssl":' + Ssl +
    ',"adresse":' + TexteJson(Trim(PageAdresse.Values[0])) +
    ',"portHttps":' + IntToStr(StrToIntDef(PageAdresse.Values[1], 443)) +
    ',"portHttp":' + IntToStr(StrToIntDef(PageAdresse.Values[2], 80)) + '}';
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
  if Code <> 0 then
    MsgBox('La configuration de PS Time a échoué.' + #13#10#13#10 + TexteResultat, mbError, MB_OK);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then Configurer;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if (CurPageID = wpFinished) and (TexteResultat <> '') then
    WizardForm.FinishedLabel.Caption := TexteResultat + #13#10 +
      'Premier compte : identifiant pstime et mot de passe du jour, puis création du super administrateur.';
end;
