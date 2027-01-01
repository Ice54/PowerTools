'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  parseExecutable,
  splitCommandLine,
  normalizeWindowsCommand,
  buildWindowsUninstallCommand,
  deriveForceRemovePaths,
  isUninstallRegistryKey,
  isElevationNeeded,
  runWindowsUninstallCommand,
  removePathWithPrivileges,
  deleteWindowsRegistryKey,
} = require('../clean-sweep/desktop/win-uninstall.cjs');

function makeFixtureDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cull uninstall test '));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeCommandScript(dir, name, body) {
  const scriptPath = path.join(dir, name);
  fs.writeFileSync(scriptPath, `@echo off\r\n${body}\r\n`, 'utf8');
  return scriptPath;
}

test('uninstall commands with quoted and unquoted paths containing spaces execute correctly', async (t) => {
  const dir = makeFixtureDir(t);
  const marker = path.join(dir, 'marker.txt');
  const scriptPath = writeCommandScript(dir, 'Fake Uninstaller.cmd', `echo %* > "${marker}"`);
  assert.equal(path.basename(scriptPath), 'Fake Uninstaller.cmd');

  const quoted = `"${scriptPath}" /S /quiet`;
  assert.equal(parseExecutable(quoted), scriptPath);
  assert.equal(splitCommandLine(quoted).args, '/S /quiet');

  const quotedPlan = buildWindowsUninstallCommand(
    { uninstallCommand: quoted, quietUninstallCommand: '' },
    { silent: true }
  );
  assert.equal(quotedPlan.command, quoted);
  const quotedRun = await runWindowsUninstallCommand(quotedPlan.command, { allowElevation: false });
  assert.equal(quotedRun.ok, true);
  assert.match(fs.readFileSync(marker, 'utf8'), /\/S \/quiet/);

  fs.rmSync(marker, { force: true });

  const unquoted = `${scriptPath} /S /silent`;
  assert.equal(normalizeWindowsCommand(unquoted), `"${scriptPath}" /S /silent`);
  const unquotedPlan = buildWindowsUninstallCommand(
    { uninstallCommand: unquoted, quietUninstallCommand: '' },
    { silent: false }
  );
  assert.equal(unquotedPlan.command, `"${scriptPath}" /S /silent`);
  const unquotedRun = await runWindowsUninstallCommand(unquotedPlan.command, { allowElevation: false });
  assert.equal(unquotedRun.ok, true);
  assert.match(fs.readFileSync(marker, 'utf8'), /\/S \/silent/);
});

test('MSI uninstall commands are rebuilt as /X with proper silent flags', () => {
  const guid = '{11111111-2222-3333-4444-555555555555}';
  const target = {
    uninstallCommand: `MsiExec.exe /I${guid}`,
    quietUninstallCommand: '',
    packageManager: 'msi',
    packageId: guid,
  };
  const silent = buildWindowsUninstallCommand(target, { silent: true });
  assert.equal(silent.isMsi, true);
  assert.equal(silent.command, `MsiExec.exe /X${guid} /qn /norestart`);
  const interactive = buildWindowsUninstallCommand(target, { silent: false });
  assert.equal(interactive.command, `MsiExec.exe /X${guid} /norestart`);

  const fromRegistryOnly = buildWindowsUninstallCommand(
    { uninstallCommand: `MsiExec.exe /I${guid}`, quietUninstallCommand: '' },
    { silent: true }
  );
  assert.equal(fromRegistryOnly.command, `MsiExec.exe /X${guid} /qn /norestart`);

  assert.equal(
    buildWindowsUninstallCommand({ uninstallCommand: 'MsiExec.exe /I', quietUninstallCommand: '' }).error,
    'No MSI product code was found for this entry. Try Force Remove.'
  );
});

test('uninstall failures report useful errors and elevation hints', async (t) => {
  const dir = makeFixtureDir(t);
  const failingScript = writeCommandScript(dir, 'failing uninstall.cmd', 'echo failed because it broke 1>&2\r\nexit /b 7');
  const failed = await runWindowsUninstallCommand(`"${failingScript}"`, { allowElevation: false });
  assert.equal(failed.ok, false);
  assert.equal(failed.exitCode, 7);
  assert.match(failed.error, /exited with code 7/);
  assert.match(failed.error, /failed because it broke/);

  const msiCodeScript = writeCommandScript(dir, 'msi fail.cmd', 'exit /b 1603');
  const msiFailed = await runWindowsUninstallCommand(`"${msiCodeScript}"`, {
    isMsi: true,
    allowElevation: false,
  });
  assert.equal(msiFailed.ok, false);
  assert.match(msiFailed.error, /exit code 1603/);

  const needsAdminScript = writeCommandScript(dir, 'needs admin.cmd', 'echo Access is denied. 1>&2\r\nexit /b 5');
  const needsAdmin = await runWindowsUninstallCommand(`"${needsAdminScript}"`, { allowElevation: false });
  assert.equal(needsAdmin.ok, false);
  assert.equal(needsAdmin.needsElevation, true);
  assert.equal(isElevationNeeded(1925, ''), true);
  assert.equal(isElevationNeeded(1, 'Access is denied.'), true);
  assert.equal(isElevationNeeded(1, 'unrelated failure'), false);
});

test('force remove derives safe folder candidates from install location or uninstaller path', () => {
  const guid = '{11111111-1111-1111-1111-111111111111}';
  assert.deepEqual(
    deriveForceRemovePaths({
      installPath: 'C:\\Apps\\Foo',
      uninstallCommand: '"C:\\Apps\\Foo\\Uninstall Foo.exe" /allusers',
      quietUninstallCommand: '',
    }),
    ['C:\\Apps\\Foo']
  );
  assert.deepEqual(
    deriveForceRemovePaths({
      installPath: '',
      uninstallCommand: '"D:\\Games\\Bar\\unins000.exe" /S',
      quietUninstallCommand: '',
    }),
    ['D:\\Games\\Bar']
  );
  assert.deepEqual(
    deriveForceRemovePaths({
      installPath: 'C:\\Program Files\\JetBrains\\CLion',
      uninstallCommand: '"C:\\Program Files\\JetBrains\\CLion\\bin\\Uninstall.exe" /S',
      quietUninstallCommand: '',
    }),
    ['C:\\Program Files\\JetBrains\\CLion']
  );
  assert.deepEqual(
    deriveForceRemovePaths({
      installPath: '',
      uninstallCommand: `MsiExec.exe /I${guid}`,
      quietUninstallCommand: '',
    }),
    []
  );
});

test('uninstall registry keys are validated before deletion', async () => {
  assert.equal(
    isUninstallRegistryKey('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CullFixture'),
    true
  );
  assert.equal(
    isUninstallRegistryKey(
      'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CullFixture'
    ),
    true
  );
  assert.equal(isUninstallRegistryKey('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'), false);
  assert.equal(isUninstallRegistryKey('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall'), false);
  assert.equal(
    isUninstallRegistryKey(
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CullFixture\\SubKey'
    ),
    false
  );

  const rejected = await deleteWindowsRegistryKey(
    'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    { allowElevation: false }
  );
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /outside the Windows Uninstall keys/);
});

test('force remove deletes disposable folders and tolerates missing paths', async (t) => {
  const dir = makeFixtureDir(t);
  const target = path.join(dir, 'Program Folder');
  fs.mkdirSync(path.join(target, 'nested'), { recursive: true });
  fs.writeFileSync(path.join(target, 'nested', 'file.txt'), 'disposable');

  const res = await removePathWithPrivileges(target, { allowElevation: false, killProcesses: false });
  assert.equal(res.ok, true);
  assert.equal(fs.existsSync(target), false);

  const missing = await removePathWithPrivileges(target, { allowElevation: false, killProcesses: false });
  assert.equal(missing.ok, true);
});
