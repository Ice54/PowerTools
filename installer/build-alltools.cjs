#!/usr/bin/env node
// Builds the PowerTools all-tools Windows installer (Husk + Folio + Cull).
//
// Inputs (override with environment variables or CLI flags):
//   --folio-dir  <dir>  or FOLIO_UNPACKED_DIR  (default: pdf-studio/desktop/release/win-unpacked)
//   --cull-dir   <dir>  or CULL_UNPACKED_DIR   (default: clean-sweep/desktop/release/win-unpacked)
//   --husk-dir   <dir>  or HUSK_PORTABLE_DIR   (default: ../Husk/desktop/release/portable)
//   --version    <ver>  or SUITE_VERSION       (default: root package.json version)
//   --check             validate inputs and print resolved paths without compiling
//
// Signing (optional, same convention as Husk):
//   POWERTOOLS_SIGNTOOL_NAME / POWERTOOLS_SIGNTOOL_COMMAND
//   Example: POWERTOOLS_SIGNTOOL_COMMAND="signtool sign /fd sha256 /tr http://timestamp.digicert.com /td sha256 /f cert.pfx /p secret $f"

const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = { check: false };
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i];
    if (raw === '--check') args.check = true;
    else if (raw === '--folio-dir') args.folioDir = argv[++i];
    else if (raw === '--cull-dir') args.cullDir = argv[++i];
    else if (raw === '--husk-dir') args.huskDir = argv[++i];
    else if (raw === '--version') args.version = argv[++i];
    else if (raw === '--help' || raw === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${raw}`);
  }
  return args;
}

function findIscc() {
  const candidates = [
    process.env.ISCC,
    'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe',
    'C:\\Program Files\\Inno Setup 6\\ISCC.exe',
    'C:\\Program Files\\Inno Setup 7\\ISCC.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Programs', 'Inno Setup 7', 'ISCC.exe')
      : '',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Programs', 'Inno Setup 6', 'ISCC.exe')
      : '',
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  try {
    const result = spawnSync('iscc', [], { stdio: 'ignore' });
    if (result.status === 0) return 'iscc';
  } catch {
    // fall through
  }
  throw new Error('ISCC.exe not found. Install Inno Setup 6 or 7 (or set ISCC).');
}

function resolveInputDir(cliValue, envValue, fallback) {
  const value = cliValue || envValue || fallback;
  return path.resolve(repoRoot, value);
}

function assertAppDir(label, dir, exeName, hints) {
  if (!fs.existsSync(dir)) {
    throw new Error(
      `${label} folder not found: ${dir}\nBuild it first (${hints}) or pass --${label.toLowerCase()}-dir / env override.`
    );
  }
  if (!fs.existsSync(path.join(dir, exeName))) {
    throw new Error(`${label} executable missing: ${path.join(dir, exeName)}`);
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      'Usage: node installer/build-alltools.cjs [--folio-dir <dir>] [--cull-dir <dir>] [--husk-dir <dir>] [--version <ver>] [--check]'
    );
    return;
  }

  const folioDir = resolveInputDir(args.folioDir, process.env.FOLIO_UNPACKED_DIR, 'pdf-studio/desktop/release/win-unpacked');
  const cullDir = resolveInputDir(args.cullDir, process.env.CULL_UNPACKED_DIR, 'clean-sweep/desktop/release/win-unpacked');
  const huskDir = resolveInputDir(args.huskDir, process.env.HUSK_PORTABLE_DIR, '../Husk/desktop/release/portable');
  const rootPkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const version = String(args.version || process.env.SUITE_VERSION || rootPkg.version || '1.0.0').trim();
  if (!/^\d+\.\d+\.\d+([-.][0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error(`Invalid suite version: ${version}`);
  }

  const problems = [];
  try {
    assertAppDir('Folio', folioDir, 'Folio.exe', 'cd pdf-studio/desktop && npm run build:win (win-unpacked is created by electron-builder)');
  } catch (error) {
    problems.push(error.message);
  }
  try {
    assertAppDir('Cull', cullDir, 'Cull.exe', 'cd clean-sweep/desktop && npm run build:win');
  } catch (error) {
    problems.push(error.message);
  }
  try {
    assertAppDir('Husk', huskDir, 'Husk.exe', 'cd ../Husk/desktop && npm run dist:portable');
  } catch (error) {
    problems.push(error.message);
  }

  console.log(`Folio: ${folioDir}`);
  console.log(`Cull:  ${cullDir}`);
  console.log(`Husk:  ${huskDir}`);
  console.log(`Version: ${version}`);

  if (problems.length) {
    for (const problem of problems) console.error(`\n[missing] ${problem}`);
    process.exitCode = 1;
    return;
  }
  if (args.check) {
    console.log('All installer inputs are present.');
    return;
  }

  const iscc = findIscc();
  const isccArgs = [
    path.join(__dirname, 'PowerToolsSuite.iss'),
    `/DAppVersion=${version}`,
    `/DFolioDir=${folioDir}`,
    `/DCullDir=${cullDir}`,
    `/DHuskDir=${huskDir}`,
  ];
  const signToolName = String(process.env.POWERTOOLS_SIGNTOOL_NAME || '').trim();
  const signToolCommand = String(process.env.POWERTOOLS_SIGNTOOL_COMMAND || '').trim();
  if (signToolName && signToolCommand) {
    isccArgs.push(`/S${signToolName}=${signToolCommand}`, `/DSignToolName=${signToolName}`);
    console.log(`Signing installer with Inno SignTool "${signToolName}".`);
  } else {
    console.log('No POWERTOOLS_SIGNTOOL_NAME/POWERTOOLS_SIGNTOOL_COMMAND set; building an unsigned installer.');
  }

  execFileSync(iscc, isccArgs, { stdio: 'inherit', cwd: repoRoot });
  const output = path.join(__dirname, 'release', 'PowerTools-Suite-Setup.exe');
  if (!fs.existsSync(output)) {
    throw new Error(`ISCC finished but ${output} was not created.`);
  }
  console.log(`Installer written to ${output}`);
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
}
