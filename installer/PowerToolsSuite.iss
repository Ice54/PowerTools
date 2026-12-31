; PowerTools all-tools installer: installs Folio, Cull, and Husk together and
; writes the shared suite theme preference read by all three apps.
;
; Build with `node installer/build-alltools.cjs` so the app folders and optional
; signing tool are resolved for you.

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

#ifndef FolioDir
  #define FolioDir "..\pdf-studio\desktop\release\win-unpacked"
#endif
#ifndef CullDir
  #define CullDir "..\clean-sweep\desktop\release\win-unpacked"
#endif
#ifndef HuskDir
  #define HuskDir "..\..\Husk\desktop\release\portable"
#endif

[Setup]
AppId={{B4C7E2A1-5D3F-4A8B-9C1E-7F2D6A9B3C4E}
AppName=PowerTools Suite
AppVersion={#AppVersion}
AppVerName=PowerTools Suite {#AppVersion}
AppPublisher=Ice54
AppPublisherURL=https://github.com/Ice54/PowerTools
AppSupportURL=https://github.com/Ice54/PowerTools/issues
AppUpdatesURL=https://github.com/Ice54/PowerTools/releases
VersionInfoVersion={#AppVersion}
VersionInfoCompany=Ice54
VersionInfoDescription=PowerTools Suite all-tools installer (Husk, Folio, Cull)
VersionInfoProductName=PowerTools Suite
DefaultDirName={autopf}\PowerTools Suite
DefaultGroupName=PowerTools Suite
DisableProgramGroupPage=yes
CloseApplications=yes
RestartApplications=no
SetupIconFile=PowerTools.ico
UninstallDisplayName=PowerTools Suite
UninstallDisplayIcon={app}\PowerTools.ico
OutputDir=release
OutputBaseFilename=PowerTools-Suite-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
LicenseFile=..\LICENSE
; Optional Authenticode signing hook supplied by build-alltools.cjs via
; /DSignToolName=<name> and /S<name>=<signtool command using $f>.
#ifdef SignToolName
SignTool={#SignToolName}
SignedUninstaller=yes
#endif

[Types]
Name: "full"; Description: "Full installation (Husk, Folio, and Cull)"
Name: "custom"; Description: "Custom installation"; Flags: iscustom

[Components]
Name: "folio"; Description: "Folio - 38-tool offline PDF suite"; Types: full custom
Name: "cull"; Description: "Cull - Batch uninstaller and leftover cleaner"; Types: full custom
Name: "husk"; Description: "Husk - Game, save, emulator, ROM, and clip backup"; Types: full custom

[Tasks]
Name: "desktopicon"; Description: "Create desktop shortcuts"; GroupDescription: "Additional shortcuts:"; Flags: unchecked

[Files]
Source: "PowerTools.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#FolioDir}\*"; DestDir: "{app}\Folio"; Components: folio; Flags: recursesubdirs createallsubdirs ignoreversion
Source: "{#CullDir}\*"; DestDir: "{app}\Cull"; Components: cull; Flags: recursesubdirs createallsubdirs ignoreversion
Source: "{#HuskDir}\*"; DestDir: "{app}\Husk"; Components: husk; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\Folio"; Filename: "{app}\Folio\Folio.exe"; Components: folio; IconFilename: "{app}\Folio\Folio.exe"; Flags: createonlyiffileexists
Name: "{group}\Cull"; Filename: "{app}\Cull\Cull.exe"; Components: cull; IconFilename: "{app}\Cull\Cull.exe"; Flags: createonlyiffileexists
Name: "{group}\Husk"; Filename: "{app}\Husk\Husk.exe"; Components: husk; IconFilename: "{app}\Husk\Husk.exe"; Flags: createonlyiffileexists
Name: "{group}\Uninstall PowerTools Suite"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Folio"; Filename: "{app}\Folio\Folio.exe"; Components: folio; Tasks: desktopicon; IconFilename: "{app}\Folio\Folio.exe"; Flags: createonlyiffileexists
Name: "{autodesktop}\Cull"; Filename: "{app}\Cull\Cull.exe"; Components: cull; Tasks: desktopicon; IconFilename: "{app}\Cull\Cull.exe"; Flags: createonlyiffileexists
Name: "{autodesktop}\Husk"; Filename: "{app}\Husk\Husk.exe"; Components: husk; Tasks: desktopicon; IconFilename: "{app}\Husk\Husk.exe"; Flags: createonlyiffileexists

[Code]
var
  ThemePage: TInputOptionWizardPage;

function SuiteThemePath(): String;
begin
  Result := ExpandConstant('{userappdata}\PowerTools\suite-theme.json');
end;

function ThemeIdFromIndex(Index: Integer): String;
begin
  if Index = 1 then
    Result := 'powertools-obsidian'
  else if Index = 2 then
    Result := 'powertools-alabaster'
  else
    Result := 'husk-amber';
end;

procedure InitializeWizard();
var
  Raw: AnsiString;
  ExistingPath: String;
begin
  ThemePage := CreateInputOptionPage(
    wpSelectComponents,
    'Suite theme',
    'Choose the look for your PowerTools suite',
    'Husk, Folio, and Cull read this preference on first launch from %APPDATA%\PowerTools\suite-theme.json. Any theme already chosen inside an app still wins.',
    True,
    False
  );
  ThemePage.Add('Husk Amber (default) - warm amber accent for Husk');
  ThemePage.Add('PowerTools Obsidian - matte dark with pewter-slate accents');
  ThemePage.Add('PowerTools Alabaster - crisp light with pewter-slate accents');

  ThemePage.Values[0] := True;
  ExistingPath := SuiteThemePath();
  if FileExists(ExistingPath) then
  begin
    if LoadStringFromFile(ExistingPath, Raw) then
    begin
      if Pos('powertools-obsidian', String(Raw)) > 0 then
        ThemePage.Values[1] := True
      else if Pos('powertools-alabaster', String(Raw)) > 0 then
        ThemePage.Values[2] := True;
    end;
  end;
end;

procedure WriteSuiteTheme();
var
  ThemeId: String;
  ThemePath: String;
  Json: String;
  Index: Integer;
begin
  Index := 0;
  if ThemePage.Values[1] then
    Index := 1
  else if ThemePage.Values[2] then
    Index := 2;
  ThemeId := ThemeIdFromIndex(Index);
  ThemePath := SuiteThemePath();
  ForceDirectories(ExtractFileDir(ThemePath));
  Json := '{"version":1,"theme":"' + ThemeId +
    '","source":"powertools-alltools","updatedAt":"' +
    GetDateTimeString('yyyy/mm/dd hh:nn:ss', '-', ':') + '"}';
  SaveStringToFile(ThemePath, Json, False);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
    WriteSuiteTheme();
end;
