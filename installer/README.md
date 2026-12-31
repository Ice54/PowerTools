# PowerTools all-tools installer

`PowerTools-Suite-Setup.exe` installs **Folio**, **Cull**, and **Husk** together, writes
`%APPDATA%\PowerTools\suite-theme.json`, and lets the user choose the initial suite theme:

- **Husk Amber** (`husk-amber`) — default Husk palette.
- **PowerTools Obsidian** (`powertools-obsidian`) — dark palette for Husk, Folio, and Cull.
- **PowerTools Alabaster** (`powertools-alabaster`) — light palette for Husk, Folio, and Cull.

The file is read on first launch. A theme the user already saved inside an app is never overwritten.

## Building

Build the Windows apps first:

```powershell
# Folio (produces pdf-studio/desktop/release/win-unpacked)
cd pdf-studio/desktop; npm install; npm run build:win
# Cull (produces clean-sweep/desktop/release/win-unpacked)
cd clean-sweep/desktop; npm install; npm run build:win
# Husk companion repo (produces desktop/release/portable)
cd ../Husk/desktop; npm install; npm run dist:portable
```

Then build the combined installer from this repository:

```powershell
node installer/build-alltools.cjs
```

Override input folders with `--folio-dir`, `--cull-dir`, `--husk-dir` or the
`FOLIO_UNPACKED_DIR`, `CULL_UNPACKED_DIR`, `HUSK_PORTABLE_DIR` environment variables.
Run `node installer/build-alltools.cjs --check` to validate the inputs without compiling.
The output is `installer/release/PowerTools-Suite-Setup.exe`.

## Windows SmartScreen and signing

Unsigned installers and executables trigger SmartScreen "unknown publisher" warnings until a
trusted code-signing certificate builds reputation; metadata and icons alone do not remove them.
The build supports the same optional Inno Setup signing hook as Husk:

```powershell
$env:POWERTOOLS_SIGNTOOL_NAME = 'signtool'
$env:POWERTOOLS_SIGNTOOL_COMMAND = 'signtool sign /fd sha256 /tr http://timestamp.digicert.com /td sha256 /sha1 <CERT_THUMBPRINT> $f'
node installer/build-alltools.cjs
```

`$f` is replaced by Inno Setup with the file being signed. Use a certificate installed
in the current user's certificate store (or a custom command that reads the certificate
from a secure store); do not commit certificates or passwords.

The individual Folio/Cull builds pick up electron-builder's standard `CSC_LINK` /
`CSC_KEY_PASSWORD` secrets in release CI, and the all-tools workflow signs the Husk
portable exe and suite installer with `WINDOWS_CERTIFICATE_BASE64` /
`WINDOWS_CERTIFICATE_PASSWORD` when those secrets are set.
