# Security policy

## Supported versions

Security fixes are applied on the `main` branch and shipped in the next versioned release for **Folio** (`pdf-studio/`) and **Cull** (`clean-sweep/`).

| Component | Supported |
| --- | --- |
| Latest release / `main` | Yes |
| Older releases | No |

## Reporting a vulnerability

Please **do not** open a public issue for a security problem.

Use GitHub's private vulnerability reporting on this repository:

1. Open the repository's **Security** tab.
2. Select **Report a vulnerability**.
3. Describe the affected app (`pdf-studio/` or `clean-sweep/`), version or commit, reproduction steps, and whether it requires a crafted document, URL, or local filesystem state.

## Scope

PowerTools utilities run locally in the browser and in sandboxed Electron desktop wrappers:

- **Folio (`pdf-studio/`):** PDF parsing/redaction guarantees, XSS or script execution in HTML/Markdown conversion or reader views, `url-to-pdf` navigation handling, optional BYOK API key storage boundaries, in-app update URL validation, and Electron IPC hardening.
- **Cull (`clean-sweep/`):** Path traversal guards, protected-directory checks, registry/package manager command escaping during uninstall and leftover cleanup, Trash quarantine behavior, in-app update URL validation, and Electron IPC hardening.
- **Electron wrapper:** Context isolation (`contextIsolation: true`), disabled `nodeIntegration`, `sandbox: true`, restricted external link handling, and reading only the documented `suite-theme.json` theme id from `%APPDATA%\PowerTools`.
- **All-tools installer (`installer/`):** Safe theme JSON writing into `%APPDATA%\PowerTools\suite-theme.json`, validated app folder inputs, and optional signing hooks that never embed certificates or passwords in the repository.

Please do not include real API keys, private documents, or sensitive local paths in vulnerability reports.
