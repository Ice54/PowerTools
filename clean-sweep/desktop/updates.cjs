const REPO = 'Ice54/PowerTools';
const RELEASES_URL = `https://github.com/${REPO}/releases`;
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases?per_page=50`;

function parseVersion(text) {
  const match = String(text || '')
    .trim()
    .replace(/^v/i, '')
    .match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || '',
    raw: match[0],
  };
}

function compareVersions(a, b) {
  const left = typeof a === 'string' ? parseVersion(a) : a;
  const right = typeof b === 'string' ? parseVersion(b) : b;
  if (!left || !right) return 0;
  for (const key of ['major', 'minor', 'patch']) {
    if (left[key] !== right[key]) return left[key] > right[key] ? 1 : -1;
  }
  // A stable release outranks a prerelease with the same core version.
  if (!left.prerelease && right.prerelease) return 1;
  if (left.prerelease && !right.prerelease) return -1;
  if (left.prerelease === right.prerelease) return 0;
  return left.prerelease > right.prerelease ? 1 : -1;
}

function pickDownloadAsset(assets, productName) {
  const names = Array.isArray(assets) ? assets : [];
  const platform = process.platform;
  const candidates =
    platform === 'win32'
      ? [`${productName}-Setup-win-x64.exe`, `${productName}-Portable-win-x64.exe`]
      : platform === 'darwin'
        ? [`${productName}-mac.dmg`, `${productName}-mac.zip`]
        : [`${productName}-linux-x64.AppImage`, `${productName}-linux-x64.deb`];
  for (const candidate of candidates) {
    const found = names.find((asset) => asset && asset.name === candidate && typeof asset.browser_download_url === 'string');
    if (found && /^https:\/\/github\.com\/Ice54\/PowerTools\//.test(found.browser_download_url)) {
      return found.browser_download_url;
    }
  }
  return '';
}

async function checkForUpdates({ currentVersion, tagPrefix, productName }) {
  const fallback = {
    ok: false,
    currentVersion,
    latestVersion: '',
    updateAvailable: false,
    releaseUrl: RELEASES_URL,
    downloadUrl: '',
    publishedAt: '',
    notes: '',
    error: '',
  };
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 12000) : null;
  try {
    const response = await fetch(RELEASES_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `PowerTools-${productName}/${currentVersion}`,
      },
      signal: controller ? controller.signal : undefined,
    });
    if (!response.ok) {
      return { ...fallback, error: `GitHub responded with HTTP ${response.status}.` };
    }
    const releases = await response.json();
    if (!Array.isArray(releases)) {
      return { ...fallback, error: 'Unexpected response from GitHub.' };
    }
    let best = null;
    let bestVersion = null;
    for (const release of releases) {
      if (!release || release.draft) continue;
      const tag = String(release.tag_name || '');
      if (!tag.startsWith(tagPrefix)) continue;
      if (release.prerelease) continue;
      const version = parseVersion(tag.slice(tagPrefix.length));
      if (!version) continue;
      if (version.prerelease) continue;
      if (!bestVersion || compareVersions(version, bestVersion) > 0) {
        best = release;
        bestVersion = version;
      }
    }
    if (!best) {
      return {
        ...fallback,
        ok: true,
        error: '',
        message: 'No published release was found yet.',
      };
    }
    const latestVersion = bestVersion.raw.replace(/^v/i, '');
    const releaseUrl =
      typeof best.html_url === 'string' && best.html_url.startsWith(`https://github.com/${REPO}/releases/`)
        ? best.html_url
        : RELEASES_URL;
    return {
      ok: true,
      currentVersion,
      latestVersion,
      updateAvailable: compareVersions(latestVersion, currentVersion) > 0,
      releaseUrl,
      downloadUrl: pickDownloadAsset(best.assets, productName),
      publishedAt: typeof best.published_at === 'string' ? best.published_at : '',
      notes: typeof best.body === 'string' ? best.body.slice(0, 4000) : '',
      error: '',
    };
  } catch (err) {
    return {
      ...fallback,
      error: err && err.name === 'AbortError' ? 'Update check timed out.' : 'Could not reach GitHub.',
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function openRelease(url) {
  const { shell } = require('electron');
  const candidate = String(url || '').trim();
  const target = candidate.startsWith(`https://github.com/${REPO}/`) || candidate === RELEASES_URL ? candidate : RELEASES_URL;
  await shell.openExternal(target);
  return { ok: true };
}

module.exports = {
  REPO,
  RELEASES_URL,
  parseVersion,
  compareVersions,
  checkForUpdates,
  openRelease,
};
