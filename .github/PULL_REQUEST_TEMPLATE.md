## Summary
<!-- What does this PR change, and why? Link any related issue. -->

## Affected area
- [ ] Folio (`pdf-studio/`)
- [ ] Cull (`clean-sweep/`)
- [ ] Portal (`portal/`)
- [ ] CI / Workflows / Docs (`.github/`, `README.md`)

## How this was tested
<!-- Note which web builds, type checks, Electron smoke flows, or OS targets were exercised. -->

## Checklist
- [ ] `npm run build` and `npm run lint` pass in modified web workspaces (`pdf-studio/web`, `clean-sweep/web`)
- [ ] `node --check` passes on modified Electron files (`main.js`, `preload.js`)
- [ ] Electron renderer boundary stays intact (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`)
- [ ] `CHANGELOG.md` and `README.md` are updated when user-facing features or versions change
- [ ] No secrets, API keys, or personal paths are included
