const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Shared PowerTools suite theme contract, written by the all-tools installer:
//   %APPDATA%\PowerTools\suite-theme.json
//   { "version": 1, "theme": "husk-amber" | "powertools-obsidian" | "powertools-alabaster", ... }
const SUITE_THEME_FILE = 'suite-theme.json';
const SUITE_THEME_DIR = 'PowerTools';

const SUITE_THEME_ALIASES = {
  'husk-amber': 'husk-amber',
  amber: 'husk-amber',
  dark: 'husk-amber',
  'powertools-obsidian': 'powertools-obsidian',
  obsidian: 'powertools-obsidian',
  'powertools-alabaster': 'powertools-alabaster',
  alabaster: 'powertools-alabaster',
};

function suiteThemePath() {
  let base = process.env.APPDATA;
  if (!base && process.platform === 'win32') {
    base = path.join(os.homedir(), 'AppData', 'Roaming');
  }
  if (!base && process.platform === 'darwin') {
    base = path.join(os.homedir(), 'Library', 'Application Support');
  }
  if (!base) base = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(base, SUITE_THEME_DIR, SUITE_THEME_FILE);
}

function normalizeSuiteThemeId(value) {
  const key = String(value || '').trim().toLowerCase();
  return SUITE_THEME_ALIASES[key] || '';
}

// Folio/Cull only have dark and light palettes. Suite "husk-amber" leaves them
// on their own default; obsidian/alabaster seeds dark/light for fresh profiles.
function toFolioCullMode(value) {
  const id = normalizeSuiteThemeId(value);
  if (id === 'powertools-obsidian') return 'dark';
  if (id === 'powertools-alabaster') return 'light';
  return '';
}

function readSuiteTheme() {
  try {
    const raw = JSON.parse(fs.readFileSync(suiteThemePath(), 'utf8'));
    if (!raw || typeof raw !== 'object') return '';
    return normalizeSuiteThemeId(raw.theme);
  } catch {
    return '';
  }
}

module.exports = {
  SUITE_THEME_FILE,
  SUITE_THEME_DIR,
  suiteThemePath,
  normalizeSuiteThemeId,
  toFolioCullMode,
  readSuiteTheme,
};
