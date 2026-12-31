const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const folioSuite = require('../pdf-studio/desktop/suite-theme.cjs');
const cullSuite = require('../clean-sweep/desktop/suite-theme.cjs');
const folioUpdates = require('../pdf-studio/desktop/updates.cjs');
const cullUpdates = require('../clean-sweep/desktop/updates.cjs');

test('suite theme files and both app copies normalize the same ids', () => {
  assert.equal(folioSuite.normalizeSuiteThemeId('husk-amber'), 'husk-amber');
  assert.equal(folioSuite.normalizeSuiteThemeId('Powertools-Obsidian'), 'powertools-obsidian');
  assert.equal(folioSuite.normalizeSuiteThemeId('powertools-alabaster'), 'powertools-alabaster');
  assert.equal(folioSuite.normalizeSuiteThemeId('neon'), '');
  assert.equal(cullSuite.normalizeSuiteThemeId('alabaster'), 'powertools-alabaster');
  assert.equal(folioSuite.toFolioCullMode('powertools-obsidian'), 'dark');
  assert.equal(folioSuite.toFolioCullMode('powertools-alabaster'), 'light');
  assert.equal(folioSuite.toFolioCullMode('husk-amber'), '');
});

test('suite theme reader uses %APPDATA%\\PowerTools\\suite-theme.json', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'powertools-suite-theme-'));
  const previous = process.env.APPDATA;
  t.after(() => {
    if (previous === undefined) delete process.env.APPDATA;
    else process.env.APPDATA = previous;
    fs.rmSync(temp, { recursive: true, force: true });
  });
  process.env.APPDATA = temp;
  assert.equal(folioSuite.readSuiteTheme(), '');
  fs.mkdirSync(path.join(temp, 'PowerTools'), { recursive: true });
  fs.writeFileSync(
    path.join(temp, 'PowerTools', 'suite-theme.json'),
    JSON.stringify({ version: 1, theme: 'powertools-obsidian', source: 'powertools-alltools' }),
    'utf8'
  );
  assert.equal(folioSuite.readSuiteTheme(), 'powertools-obsidian');
  assert.equal(cullSuite.readSuiteTheme(), 'powertools-obsidian');
  fs.writeFileSync(path.join(temp, 'PowerTools', 'suite-theme.json'), '{ not json', 'utf8');
  assert.equal(folioSuite.readSuiteTheme(), '');
});

test('update version parsing and comparison', () => {
  assert.deepEqual(folioUpdates.parseVersion('pdf-studio-v1.2.3'), null);
  assert.equal(folioUpdates.parseVersion('1.2.3').raw, '1.2.3');
  assert.equal(folioUpdates.compareVersions('1.2.3', '1.2.3'), 0);
  assert.equal(folioUpdates.compareVersions('1.2.4', '1.2.3'), 1);
  assert.equal(folioUpdates.compareVersions('1.10.0', '1.9.9'), 1);
  assert.equal(folioUpdates.compareVersions('2.0.0', '1.9.9'), 1);
  assert.equal(folioUpdates.compareVersions('1.2.3', '1.2.4'), -1);
  assert.equal(folioUpdates.compareVersions('1.2.3', '1.2.3-beta.1'), 1);
  assert.equal(folioUpdates.compareVersions('1.2.3-beta.1', '1.2.3'), -1);
});

test('update check filters to the app tag stream and picks the newest stable release', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => {
    global.fetch = originalFetch;
  });
  global.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => [
      {
        draft: false,
        prerelease: false,
        tag_name: 'pdf-studio-v1.4.0',
        html_url: 'https://github.com/Ice54/PowerTools/releases/tag/pdf-studio-v1.4.0',
        published_at: '2026-12-01T00:00:00Z',
        body: 'Notes',
        assets: [
          { name: 'Folio-Setup-win-x64.exe', browser_download_url: 'https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.4.0/Folio-Setup-win-x64.exe' },
        ],
      },
      {
        draft: false,
        prerelease: false,
        tag_name: 'clean-sweep-v9.0.0',
        html_url: 'https://github.com/Ice54/PowerTools/releases/tag/clean-sweep-v9.0.0',
        assets: [],
      },
      {
        draft: false,
        prerelease: true,
        tag_name: 'pdf-studio-v9.0.0',
        html_url: 'https://github.com/Ice54/PowerTools/releases/tag/pdf-studio-v9.0.0',
        assets: [],
      },
      {
        draft: false,
        prerelease: false,
        tag_name: 'pdf-studio-v1.3.0',
        html_url: 'https://github.com/Ice54/PowerTools/releases/tag/pdf-studio-v1.3.0',
        assets: [],
      },
      {
        draft: false,
        prerelease: true,
        tag_name: 'pdf-studio-v1.5.0-beta.1',
        html_url: 'https://github.com/Ice54/PowerTools/releases/tag/pdf-studio-v1.5.0-beta.1',
        assets: [],
      },
    ],
  });
  const result = await folioUpdates.checkForUpdates({
    currentVersion: '1.3.0',
    tagPrefix: 'pdf-studio-v',
    productName: 'Folio',
  });
  assert.equal(result.ok, true);
  assert.equal(result.latestVersion, '1.4.0');
  assert.equal(result.updateAvailable, true);
  assert.equal(result.releaseUrl, 'https://github.com/Ice54/PowerTools/releases/tag/pdf-studio-v1.4.0');
  if (process.platform === 'win32') {
    assert.match(result.downloadUrl, /Folio-Setup-win-x64\.exe$/);
  }
  const upToDate = await folioUpdates.checkForUpdates({
    currentVersion: '1.4.0',
    tagPrefix: 'pdf-studio-v',
    productName: 'Folio',
  });
  assert.equal(upToDate.ok, true);
  assert.equal(upToDate.updateAvailable, false);
});

test('update check reports HTTP and network failures without throwing', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => {
    global.fetch = originalFetch;
  });
  global.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const failed = await cullUpdates.checkForUpdates({
    currentVersion: '1.0.0',
    tagPrefix: 'clean-sweep-v',
    productName: 'Cull',
  });
  assert.equal(failed.ok, false);
  assert.match(failed.error, /503/);
  global.fetch = async () => {
    throw new Error('offline');
  };
  const offline = await cullUpdates.checkForUpdates({
    currentVersion: '1.0.0',
    tagPrefix: 'clean-sweep-v',
    productName: 'Cull',
  });
  assert.equal(offline.ok, false);
  assert.match(offline.error, /GitHub/);
});
