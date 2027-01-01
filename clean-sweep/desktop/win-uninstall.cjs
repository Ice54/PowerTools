'use strict';

const { exec, execFile } = require('node:child_process');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');

const MSI_PRODUCT_CODE_RE = /\{[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\}/;
const MSI_SUCCESS_CODES = new Set([0, 3010, 1641]);
const UNINSTALL_REGISTRY_KEY_RE = /^HK(?:LM|CU)\\Software\\(?:WOW6432Node\\)?Microsoft\\Windows\\CurrentVersion\\Uninstall\\[^\\]+$/i;
const MSI_ERROR_MESSAGES = {
  1602: 'Uninstall was cancelled.',
  1603: 'Uninstall failed (exit code 1603). The installer may be in use or need administrator rights.',
  1618: 'Another installation is already in progress. Wait for it to finish and try again.',
  1619: 'The installation package could not be opened.',
  1638: 'Another version of this product is already installed.',
  1925: 'Administrator privileges are required to uninstall this app.',
};

function parseExecutable(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('"')) {
    const end = trimmed.indexOf('"', 1);
    return end > 1 ? trimmed.slice(1, end) : '';
  }
  const exeMatch = trimmed.match(/^(.+?\.(?:exe|com|bat|cmd))(?=\s|$)/i);
  if (exeMatch) return exeMatch[1];
  return trimmed.split(/\s+/)[0] || '';
}

function normalizeWindowsCommand(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed || trimmed.startsWith('"')) return trimmed;
  const executable = parseExecutable(trimmed);
  if (!executable || !/\s/.test(executable)) return trimmed;
  if (!trimmed.toLowerCase().startsWith(executable.toLowerCase())) return trimmed;
  return `"${executable}"${trimmed.slice(executable.length)}`;
}

function splitCommandLine(raw) {
  const normalized = normalizeWindowsCommand(raw);
  const executable = parseExecutable(normalized);
  if (!normalized || !executable) return { executable: '', args: '' };
  let rest = '';
  if (normalized.startsWith('"')) {
    const end = normalized.indexOf('"', 1);
    rest = end >= 0 ? normalized.slice(end + 1) : '';
  } else if (normalized.toLowerCase().startsWith(executable.toLowerCase())) {
    rest = normalized.slice(executable.length);
  } else {
    rest = normalized;
  }
  return { executable, args: rest.trim() };
}

function isMsiExecutable(executable) {
  const base = path.basename(String(executable || '')).toLowerCase();
  return base === 'msiexec' || base === 'msiexec.exe';
}

function extractMsiProductCode(target) {
  if (!target || typeof target !== 'object') return '';
  for (const raw of [target.packageId, target.uninstallCommand, target.quietUninstallCommand]) {
    const match = String(raw || '').match(MSI_PRODUCT_CODE_RE);
    if (match) return match[0].toUpperCase();
  }
  return '';
}

function buildWindowsUninstallCommand(target, { silent = false } = {}) {
  const app = target && typeof target === 'object' ? target : {};
  const uninstall = String(app.uninstallCommand || '').trim();
  const quiet = String(app.quietUninstallCommand || '').trim();
  const firstExecutable = parseExecutable(uninstall) || parseExecutable(quiet);
  const productCode = extractMsiProductCode(app);
  const looksLikeMsi =
    app.packageManager === 'msi' ||
    isMsiExecutable(firstExecutable) ||
    /(?:^|[\s"'\\/])msiexec(?:\.exe)?(?:\s|"|$)/i.test(`${uninstall} ${quiet}`);

  if (looksLikeMsi) {
    if (!productCode) {
      return {
        command: '',
        isMsi: true,
        kind: 'msi',
        method: '',
        error: 'No MSI product code was found for this entry. Try Force Remove.',
      };
    }
    return {
      command: `MsiExec.exe /X${productCode}${silent ? ' /qn /norestart' : ' /norestart'}`,
      isMsi: true,
      kind: 'msi',
      productCode,
      method: silent ? 'Uninstalled MSI package silently' : 'Uninstalled MSI package',
    };
  }

  const command = normalizeWindowsCommand(silent && quiet ? quiet : uninstall || quiet);
  if (!command) {
    return {
      command: '',
      isMsi: false,
      kind: 'none',
      method: '',
      error: 'No native uninstaller available for this entry. Try Force Remove.',
    };
  }
  return {
    command,
    isMsi: false,
    kind: 'command',
    method:
      silent && quiet
        ? 'Ran silent native Windows uninstaller'
        : silent
          ? 'Ran native Windows uninstaller (no silent switch available)'
          : 'Ran native Windows uninstaller',
  };
}

function isUninstallRegistryKey(key) {
  return typeof key === 'string' && key.length <= 512 && UNINSTALL_REGISTRY_KEY_RE.test(key);
}

function deriveForceRemovePaths(target) {
  if (!target || typeof target !== 'object') return [];
  const candidates = [];
  const add = (candidate) => {
    if (!candidate) return;
    let resolved;
    try {
      resolved = path.resolve(String(candidate));
    } catch {
      return;
    }
    if (!resolved) return;
    if (!candidates.some((existing) => existing.toLowerCase() === resolved.toLowerCase())) {
      candidates.push(resolved);
    }
  };

  const installPath = String(target.installPath || '').trim();
  if (installPath) add(installPath);

  for (const raw of [target.uninstallCommand, target.quietUninstallCommand]) {
    const exe = parseExecutable(raw);
    if (!exe || !path.isAbsolute(exe)) continue;
    const base = path.basename(exe).toLowerCase();
    const isUninstallerName =
      /^unins.*\.exe$/.test(base) ||
      /^uninstall(?:er)?\.exe$/.test(base) ||
      /^maintenancetool\.exe$/.test(base);
    if (!isUninstallerName) continue;
    add(path.dirname(exe));
  }

  candidates.sort((a, b) => a.length - b.length);
  return candidates.filter(
    (candidate, index) =>
      !candidates
        .slice(0, index)
        .some((parent) => candidate.toLowerCase().startsWith(`${parent.toLowerCase()}${path.sep}`))
  );
}

function isElevationNeeded(exitCode, output) {
  if (exitCode === 5 || exitCode === 740 || exitCode === 1925) return true;
  return /(?:access is denied|access denied|requires elevation|elevation required|run as administrator|administrator privileges|insufficient privileges|privilege)/i.test(
    String(output || '')
  );
}

function lastOutputLine(output) {
  return String(output || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .pop();
}

function normalizeCommandOutcome(raw, { isMsi = false, timeoutMs = 5 * 60 * 1000 } = {}) {
  if (raw.timedOut) {
    return {
      ok: false,
      error: `Uninstaller timed out after ${Math.max(1, Math.round(timeoutMs / 60000))} minute(s).`,
    };
  }
  if (raw.ok) return { ok: true, exitCode: 0 };

  const exitCode = typeof raw.exitCode === 'number' ? raw.exitCode : null;
  if (exitCode !== null && isMsi && MSI_SUCCESS_CODES.has(exitCode)) {
    return { ok: true, exitCode };
  }
  if (exitCode === null) {
    return { ok: false, error: raw.error || 'Uninstaller failed to start.' };
  }
  if (exitCode === 1223) {
    return {
      ok: false,
      exitCode,
      error: 'Administrator permission was canceled or denied. Approve the UAC prompt and try again.',
      needsElevation: true,
    };
  }

  const output = String(raw.output || '');
  const needsElevation = isElevationNeeded(exitCode, output);
  if (MSI_ERROR_MESSAGES[exitCode]) {
    return {
      ok: false,
      exitCode,
      error: MSI_ERROR_MESSAGES[exitCode],
      needsElevation,
    };
  }
  const outputLine = lastOutputLine(output);
  return {
    ok: false,
    exitCode,
    error: `Uninstaller exited with code ${exitCode}${outputLine ? `: ${outputLine.slice(0, 240)}` : ''}.`,
    needsElevation,
  };
}

function executeShellCommand(command, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    let child = null;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      try {
        if (child && child.pid) {
          child.kill();
          if (process.platform === 'win32') {
            const { spawnSync } = require('node:child_process');
            spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
              windowsHide: true,
              stdio: 'ignore',
            });
          }
        }
      } catch {
        // best-effort cleanup
      }
      finish({ timedOut: true });
    }, timeoutMs);

    child = exec(
      command,
      {
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
      },
      (err, stdout, stderr) => {
        const output = `${stderr || ''}\n${stdout || ''}`.trim();
        if (!err) {
          finish({ ok: true, exitCode: 0, output });
          return;
        }
        if (err.killed || err.signal) {
          finish({ timedOut: true, output });
          return;
        }
        const exitCode = typeof err.code === 'number' ? err.code : null;
        if (exitCode === 0) {
          finish({ ok: true, exitCode: 0, output });
          return;
        }
        if (exitCode !== null) {
          finish({ ok: false, exitCode, output });
          return;
        }
        finish({ ok: false, exitCode: null, output, error: err.message || 'Uninstaller failed to start.' });
      }
    );
  });
}

function execFileCapture(file, args, options = {}) {
  return new Promise((resolve) => {
    execFile(
      file,
      args,
      {
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
        ...options,
      },
      (err, stdout, stderr) => {
        const output = `${stderr || ''}\n${stdout || ''}`.trim();
        if (!err) {
          resolve({ ok: true, exitCode: 0, output });
          return;
        }
        if (err.killed || err.signal) {
          resolve({ timedOut: true, output });
          return;
        }
        const exitCode = typeof err.code === 'number' ? err.code : null;
        resolve({
          ok: false,
          exitCode,
          output: output || String(err.message || ''),
        });
      }
    );
  });
}

function psSingleQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function encodePowerShell(script) {
  return Buffer.from(String(script), 'utf16le').toString('base64');
}

async function runPowerShellScript(script, { timeoutMs = 60000 } = {}) {
  const result = await execFileCapture(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(script)],
    { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }
  );
  if (result.timedOut) return { ok: false, timedOut: true, error: 'PowerShell command timed out.' };
  if (!result.ok) {
    return {
      ok: false,
      exitCode: result.exitCode,
      output: result.output,
      error: result.exitCode === null ? result.output || 'PowerShell failed to start.' : undefined,
    };
  }
  return { ok: true, exitCode: 0, output: result.output };
}

async function runElevatedPowerShellScript(script, { timeoutMs = 5 * 60 * 1000 } = {}) {
  const innerEncoded = encodePowerShell(script);
  const outer = `
$ErrorActionPreference = 'Stop'
try {
  $p = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-NonInteractive','-EncodedCommand','${innerEncoded}') -Verb RunAs -Wait -PassThru
  exit $p.ExitCode
} catch {
  Write-Output $_.Exception.Message
  exit 1223
}
`;
  const result = await execFileCapture(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(outer)],
    { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }
  );
  if (result.timedOut) return { ok: false, timedOut: true, error: 'Elevated command timed out.' };
  if (result.ok) return { ok: true, exitCode: 0, output: result.output };
  return {
    ok: false,
    exitCode: result.exitCode,
    output: result.output,
    error: result.exitCode === null ? result.output || 'Elevated PowerShell failed to start.' : undefined,
  };
}

function buildElevatedUninstallScript(command) {
  const encodedCommand = Buffer.from(String(command), 'utf8').toString('base64');
  return `
$ErrorActionPreference = 'Stop'
try {
  $cmd = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${encodedCommand}'))
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = 'cmd.exe'
  $psi.Arguments = '/d /s /c "' + $cmd + '"'
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden
  $p = [System.Diagnostics.Process]::Start($psi)
  $p.WaitForExit()
  exit $p.ExitCode
} catch {
  Write-Output $_.Exception.Message
  exit 1
}
`;
}

async function runElevatedUninstallCommand(command, { isMsi = false, timeoutMs = 5 * 60 * 1000 } = {}) {
  const result = await runElevatedPowerShellScript(buildElevatedUninstallScript(command), { timeoutMs });
  if (result.timedOut) {
    return { ok: false, error: `Uninstaller timed out after ${Math.max(1, Math.round(timeoutMs / 60000))} minute(s).` };
  }
  if (!result.ok && result.exitCode === null) {
    return { ok: false, error: result.output || 'Could not start elevated uninstaller.' };
  }
  const outcome = normalizeCommandOutcome(
    {
      ok: result.ok,
      exitCode: result.exitCode,
      output: result.output,
    },
    { isMsi, timeoutMs }
  );
  return outcome.ok ? { ...outcome, elevated: true } : outcome;
}

async function runWindowsUninstallCommand(
  command,
  { isMsi = false, timeoutMs = 5 * 60 * 1000, allowElevation = true } = {}
) {
  const raw = String(command || '').trim();
  if (!raw) {
    return Promise.resolve({ ok: false, error: 'No uninstall command was provided.' });
  }
  const normalised = normalizeWindowsCommand(raw);
  const rawResult = await executeShellCommand(normalised, timeoutMs);
  const outcome = normalizeCommandOutcome(rawResult, { isMsi, timeoutMs });
  if (outcome.ok) return outcome;
  if (outcome.needsElevation && allowElevation && process.platform === 'win32') {
    return runElevatedUninstallCommand(normalised, { isMsi, timeoutMs });
  }
  return outcome;
}

async function killProcessesInPath(targetPath, excludePids = []) {
  if (process.platform !== 'win32') return;
  const resolved = path.resolve(targetPath);
  const excluded = Array.from(
    new Set((excludePids || []).map(Number).filter((pid) => Number.isInteger(pid) && pid > 0))
  );
  const script = `
$target = [IO.Path]::GetFullPath(${psSingleQuote(resolved)}).TrimEnd('\\')
$prefix = $target + '\\'
$excluded = @(${excluded.join(',')})
Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
  $_.ExecutablePath -and $_.ProcessId -notin $excluded -and $_.ExecutablePath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)
} | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}
`;
  await runPowerShellScript(script, { timeoutMs: 15000 }).catch(() => {});
}

function isAccessDeniedError(err) {
  const code = String(err?.code || '').toUpperCase();
  if (code === 'EPERM' || code === 'EACCES') return true;
  return /(?:access is denied|access denied|operation not permitted|permission denied)/i.test(
    String(err?.message || '')
  );
}

function friendlyRemoveError(err, targetPath) {
  const code = String(err?.code || '').toUpperCase();
  if (code === 'EPERM' || code === 'EACCES') {
    return `Access denied while removing ${targetPath}. It may require administrator rights or be in use.`;
  }
  if (code === 'EBUSY' || code === 'ENOTEMPTY') {
    return `Could not remove ${targetPath} because a file is still in use. Close the application and try again.`;
  }
  return err?.message || `Could not remove ${targetPath}.`;
}

async function removePathWithPrivileges(
  targetPath,
  { allowElevation = true, killProcesses = true, excludePids = [] } = {}
) {
  if (!targetPath) return { ok: false, error: 'No path was provided.' };
  const resolved = path.resolve(targetPath);
  const remove = async () => {
    await fsp.rm(resolved, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
  };

  try {
    await remove();
    return { ok: true, elevated: false };
  } catch (firstError) {
    if (!fs.existsSync(resolved)) return { ok: true, elevated: false };

    let lastError = firstError;
    if (killProcesses && process.platform === 'win32') {
      await killProcessesInPath(resolved, excludePids);
      try {
        await remove();
        return { ok: true, elevated: false, killedProcesses: true };
      } catch (secondError) {
        if (!fs.existsSync(resolved)) return { ok: true, elevated: false, killedProcesses: true };
        lastError = secondError;
      }
    }

    if (allowElevation && process.platform === 'win32' && isAccessDeniedError(lastError)) {
      const script = `
$ErrorActionPreference = 'Stop'
try {
  Remove-Item -LiteralPath ${psSingleQuote(resolved)} -Recurse -Force -ErrorAction Stop
  exit 0
} catch {
  Write-Output $_.Exception.Message
  exit 1
}
`;
      const elevated = await runElevatedPowerShellScript(script, { timeoutMs: 5 * 60 * 1000 });
      if (elevated.ok) return { ok: true, elevated: true, killedProcesses: killProcesses };
      if (elevated.timedOut) return { ok: false, error: 'Timed out while removing the folder with administrator rights.' };
      if (elevated.exitCode === 1223) {
        return {
          ok: false,
          error: 'Administrator permission was canceled or denied. Approve the UAC prompt and try again.',
        };
      }
      return {
        ok: false,
        error: `Could not remove ${resolved}${elevated.output ? `: ${lastOutputLine(elevated.output)}` : '.'}`,
      };
    }

    return { ok: false, error: friendlyRemoveError(lastError, resolved) };
  }
}

async function deleteWindowsRegistryKey(key, { allowElevation = true } = {}) {
  if (!isUninstallRegistryKey(key)) {
    return { ok: false, error: 'Registry key is outside the Windows Uninstall keys.' };
  }
  const result = await execFileCapture('reg.exe', ['delete', key, '/f'], { timeout: 30000 });
  if (result.ok) return { ok: true };
  if (/unable to find/i.test(result.output)) return { ok: true, missing: true };
  const resultNeedsElevation = isElevationNeeded(result.exitCode, result.output);
  if (allowElevation && process.platform === 'win32' && resultNeedsElevation) {
    const script = `
$ErrorActionPreference = 'Stop'
& reg.exe delete ${psSingleQuote(key)} /f | Out-Null
exit $LASTEXITCODE
`;
    const elevated = await runElevatedPowerShellScript(script, { timeoutMs: 60000 });
    if (elevated.ok) return { ok: true, elevated: true };
    if (elevated.exitCode === 1223) {
      return {
        ok: false,
        error: 'Administrator permission was canceled or denied while removing the uninstall entry.',
      };
    }
    if (/unable to find/i.test(elevated.output || '')) return { ok: true, missing: true };
    return {
      ok: false,
      error: `Could not remove uninstall entry${elevated.output ? `: ${lastOutputLine(elevated.output)}` : '.'}`,
    };
  }
  return {
    ok: false,
    error: `Could not remove uninstall entry${result.output ? `: ${lastOutputLine(result.output)}` : '.'}`,
  };
}

module.exports = {
  MSI_PRODUCT_CODE_RE,
  MSI_SUCCESS_CODES,
  MSI_ERROR_MESSAGES,
  parseExecutable,
  normalizeWindowsCommand,
  splitCommandLine,
  isMsiExecutable,
  extractMsiProductCode,
  buildWindowsUninstallCommand,
  deriveForceRemovePaths,
  isUninstallRegistryKey,
  isElevationNeeded,
  normalizeCommandOutcome,
  runWindowsUninstallCommand,
  removePathWithPrivileges,
  deleteWindowsRegistryKey,
  killProcessesInPath,
};
