// Local source/notice preparation only. Never downloads or executes a miner.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT = path.join(ROOT, '.release/materials');
export const sha256 = data => createHash('sha256').update(data).digest('hex');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const run = (command, args, cwd = ROOT) => execFileSync(command, args, { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
const slash = name => name.split(path.sep).join('/');
const noticeName = name => /^(licen[cs]e|copying|notice|copyright|authors)([._-]|$)/i.test(name);
const exists = file => fs.existsSync(file);
const DEV_PUBLISHER = 'Publisher pending - UNQUALIFIED DEVELOPMENT ONLY';

export function validateVersions(versions) {
  const values = Object.values(versions);
  if (!values.length || values.some(v => !/^\d+\.\d+\.\d+$/.test(v)) || new Set(values).size !== 1) throw new Error('Version mismatch: package, npm lock, Cargo package/lock and Tauri must share one x.y.z version');
  return values[0];
}
export function validatePackaging(config) {
  const b = config.bundle, w = b?.windows;
  if (JSON.stringify(b?.targets) !== '["nsis"]' || w?.nsis?.installMode !== 'currentUser') throw new Error('First release requires one per-user NSIS installer');
  if (config.identifier !== 'com.ember.desktop' || config.productName !== 'Ember' || b.externalBin?.length || b.createUpdaterArtifacts !== false) throw new Error('Application identity, miner acquisition or updater boundary changed');
  if (w.allowDowngrades !== false || w.webviewInstallMode?.type !== 'downloadBootstrapper') throw new Error('Reviewed upgrade/WebView2 policy changed');
}
function preparationMetadata() {
  const pkg = readJson(path.join(ROOT, 'package.json')), npm = readJson(path.join(ROOT, 'package-lock.json'));
  const config = readJson(path.join(ROOT, 'src-tauri/tauri.conf.json'));
  const cargo = fs.readFileSync(path.join(ROOT, 'src-tauri/Cargo.toml'), 'utf8').split(/\[lib\]/)[0];
  const lock = fs.readFileSync(path.join(ROOT, 'src-tauri/Cargo.lock'), 'utf8').split('[[package]]').find(b => /^name = "ember"$/m.test(b));
  const version = validateVersions({ package: pkg.version, npm: npm.version, npmRoot: npm.packages[''].version, cargo: cargo.match(/^version = "([^"]+)"/m)?.[1], cargoLock: lock?.match(/^version = "([^"]+)"/m)?.[1], tauri: config.version });
  validatePackaging(config);
  if (!fs.readFileSync(path.join(ROOT, 'docs/RELEASE_NOTES.md'), 'utf8').includes(`# Ember ${version}`)) throw new Error('Update version-matched release notes');
  const icon = fs.readFileSync(path.join(ROOT, 'src-tauri/icons/icon.ico'));
  if (icon.readUInt16LE(0) !== 0 || icon.readUInt16LE(2) !== 1 || icon.readUInt16LE(4) < 1) throw new Error('Invalid existing ICO header');
  return { version, config };
}

export function files(root) {
  return fs.readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const file = path.join(root, entry.name);
    if (entry.isSymbolicLink() || fs.lstatSync(file).isSymbolicLink()) throw new Error(`Symlink/reparse source refused: ${file}`);
    return entry.isDirectory() ? files(file) : [file];
  });
}
function copy(from, to) {
  if (!fs.lstatSync(from).isFile()) throw new Error(`Not a regular file: ${from}`);
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to);
}
function json(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

export function checkEngine(policy, provisioner) {
  for (const [constant, key] of [['VERSION', 'version'], ['ARCHIVE', 'archive'], ['ARCHIVE_SHA256', 'sha256'], ['SIGNING_FINGERPRINT', 'signingFingerprint']]) {
    const actual = provisioner.match(new RegExp(`(?:pub )?const ${constant}: &str = "([^"]+)"`))?.[1];
    if (actual !== policy.xmrig[key]) throw new Error(`XMRig ${key} changed: review source, notices and release-policy.json before preparing materials`);
  }
  if (policy.xmrig.model !== 'user-direct-upstream-download' || policy.xmrig.modified || !/^[a-f0-9]{40}$/.test(policy.xmrig.revision)) throw new Error('XMRig distribution/model change requires a new source-delivery review');
}

function sourceFiles(root) {
  const allowed = /^(src\/|public\/|scripts\/|legal\/|docs\/(DISTRIBUTION\.md$|RELEASE_NOTES\.md$|design\/lw02a-assets\.json$)|src-tauri\/(src\/|icons\/|capabilities\/|tests\/|Cargo\.(toml|lock)$|build\.rs$|tauri\.conf\.json$)|LICENSE$|README\.md$|AGENTS\.md$|package(-lock)?\.json$|index\.html$|vite\.config\.ts$|tsconfig[^/]*\.json$)/;
  return [...new Set(run('git', ['ls-files', '-c', '-o', '--exclude-standard', '-z'], root).split('\0').filter(name => name && allowed.test(name)))].sort();
}
function fileIndex(root) {
  return Object.fromEntries(files(root).map(file => [slash(path.relative(root, file)), sha256(fs.readFileSync(file))]));
}
export function cargoChecksums(lock) {
  return new Map(lock.split('[[package]]').slice(1).map(block => {
    const get = name => block.match(new RegExp(`^${name} = "([^"]+)"`, 'm'))?.[1];
    return [`${get('name')}-${get('version')}`, get('checksum')];
  }));
}
export function verifyIndex(root, index) {
  const actual = fileIndex(root);
  if (JSON.stringify(actual) !== JSON.stringify(index)) throw new Error('Materials missing, changed or unexpectedly added; prepare a new source/notice set');
}

export function engineIdentity(xmrig) {
  return sha256(JSON.stringify(Object.fromEntries(['model', 'version', 'revision', 'archive', 'sha256', 'signingFingerprint', 'modified'].map(key => [key, xmrig[key]]))));
}
export function releaseGaps(policy, missingNotices = []) {
  const review = policy.xmrig.qualifiedAcquisitionReview;
  return [
    ...missingNotices.map(id => `Missing authoritative notice: ${id}`),
    ...policy.dependencyExceptions.filter(e => e.status !== 'resolved').map(e => `Dependency terms unresolved: ${e.id}`),
    ...(!review?.evidence || review.metadataSha256 !== engineIdentity(policy.xmrig) ? ['Qualified review of the exact XMRig acquisition/integration model (bound to current engine metadata)'] : []),
    ...(!policy.artworkRights.ownerConfirmed ? ['Owner artwork redistribution confirmation'] : []),
    ...(!policy.publisher || !policy.supportContact || !policy.initialTerritories.length ? ['Publisher/support identity and initial territories'] : []),
    ...(!policy.signing?.method || !policy.signing?.expectedSubject || !policy.signing?.certificateThumbprints?.length || !policy.signing?.timestampUrl ? ['Approved publisher signing identity/mechanism and timestamp service'] : []),
  ];
}

export function prepare(out = DEFAULT_OUT) {
  preparationMetadata();
  const policy = readJson(path.join(ROOT, 'legal/release-policy.json'));
  checkEngine(policy, fs.readFileSync(path.join(ROOT, 'src-tauri/src/mining/provisioner.rs'), 'utf8'));
  if (exists(out)) throw new Error('Output already exists; preserve it or choose a fresh directory (no automatic deletion)');
  const metadata = JSON.parse(run('cargo', ['metadata', '--manifest-path', 'src-tauri/Cargo.toml', '--locked', '--offline', '--filter-platform', policy.target, '--format-version', '1']));
  const snapshot = sourceFiles(ROOT);
  const source = path.join(out, 'source');
  for (const name of snapshot) copy(path.join(ROOT, name), path.join(source, name));
  const notices = path.join(out, 'notices');
  copy(path.join(ROOT, 'LICENSE'), path.join(notices, 'EMBER-MIT.txt'));
  for (const file of files(path.join(ROOT, 'legal'))) copy(file, path.join(notices, 'ember', path.relative(path.join(ROOT, 'legal'), file)));
  const supplements = readJson(path.join(ROOT, 'legal/dependency-supplements.json'));
  const missing = [], dependencies = [];
  const checksums = cargoChecksums(fs.readFileSync(path.join(ROOT, 'src-tauri/Cargo.lock'), 'utf8'));
  for (const pkg of metadata.packages.filter(p => p.source)) {
    if (!pkg.source.startsWith('registry+')) throw new Error(`Unreviewed dependency source: ${pkg.id}`);
    const id = `${pkg.name}-${pkg.version}`, dir = path.dirname(pkg.manifest_path);
    const originals = files(dir).filter(file => noticeName(path.basename(file)));
    const extra = supplements.filter(e => e.id === id);
    for (const file of originals) copy(file, path.join(notices, 'rust', id, path.relative(dir, file)));
    for (const entry of extra) copy(path.join(ROOT, entry.file), path.join(notices, 'rust', id, path.basename(entry.file)));
    if (!originals.length && !extra.length) {
      if (pkg.license === 'MPL-2.0') copy(path.join(ROOT, 'legal/licenses/MPL-2.0.txt'), path.join(notices, 'rust', id, 'MPL-2.0.txt'));
      else missing.push(id);
    }
    const checksum = checksums.get(id);
    if (!checksum) throw new Error(`Missing registry checksum: ${id}`);
    const vcs = exists(path.join(dir, '.cargo_vcs_info.json')) ? readJson(path.join(dir, '.cargo_vcs_info.json')) : null;
    const mustDeliverSource = /GPL|MPL/.test(pkg.license ?? '') || policy.dependencyExceptions.some(e => e.id === id);
    if (mustDeliverSource) {
      const registry = path.dirname(path.dirname(path.dirname(dir)));
      const archive = path.join(registry, 'cache', path.basename(path.dirname(dir)), `${id}.crate`);
      if (sha256(fs.readFileSync(archive)) !== checksum) throw new Error(`Upstream source archive checksum mismatch: ${id}`);
      const names = run('tar', ['-tzf', archive]).trim().split(/\r?\n/);
      if (names.some(name => !name.startsWith(id + '/') || name.includes('\\') || name.split('/').includes('..'))) throw new Error(`Unsafe source archive: ${id}`);
      const delivered = path.join(out, 'third-party-source'); fs.mkdirSync(delivered, { recursive: true });
      run('tar', ['-xzf', archive, '-C', delivered]);
      // Refuse mutated registry sources instead of describing patches as absent.
      for (const file of files(path.join(delivered, id))) {
        const name = path.relative(path.join(delivered, id), file);
        if (sha256(fs.readFileSync(file)) !== sha256(fs.readFileSync(path.join(dir, name)))) throw new Error(`Registry source modified: ${id}/${name}; record patches before distribution`);
      }
    }
    dependencies.push({ ecosystem: 'cargo', id, license: pkg.license, authors: pkg.authors, repository: pkg.repository, checksum, revision: vcs?.git?.sha1 ?? null, sourceIncluded: mustDeliverSource, noticeFiles: originals.map(f => slash(path.relative(dir, f))), supplements: extra });
  }
  const lock = readJson(path.join(ROOT, 'package-lock.json'));
  for (const [location, entry] of Object.entries(lock.packages).filter(([name]) => name)) {
    const dir = path.join(ROOT, location);
    if (!exists(dir)) {
      if (!entry.optional) throw new Error(`Install locked npm dependency first: ${location}`);
      continue; // absent optional platform tooling cannot be in this Windows build
    }
    const pkg = readJson(path.join(dir, 'package.json'));
    if (pkg.version !== entry.version) throw new Error(`npm installation/lock mismatch: ${location}`);
    const originals = files(dir).filter(file => !slash(path.relative(dir, file)).includes('node_modules/') && noticeName(path.basename(file)));
    for (const file of originals) copy(file, path.join(notices, 'npm', location.replaceAll('/', '_'), path.relative(dir, file)));
    // No node_modules/tool binaries are conveyed in the materials or app.
    // Missing notice in an unshipped compiler/test tool is not a runtime blocker.
    if (!originals.length && !entry.dev) missing.push(`${pkg.name}@${pkg.version}`);
    dependencies.push({ ecosystem: 'npm', id: `${pkg.name}@${pkg.version}`, license: pkg.license ?? entry.license, resolved: entry.resolved, integrity: entry.integrity, buildOnly: !!entry.dev, noticeStatus: originals.length ? 'originals-included' : entry.dev ? 'build-tool-not-conveyed' : 'unresolved', noticeFiles: originals.map(f => slash(path.relative(dir, f))) });
  }
  json(path.join(notices, 'dependencies.json'), dependencies);
  const noticeText = '# Ember third-party notices\n\nEmber is MIT; see EMBER-MIT.txt. Components retain their original licences.\n\n'
    + 'The rust/ and npm/ directories preserve original licence, copyright and NOTICE files, including nested bundled-code notices. This inventory conservatively includes Windows build dependencies; it does not claim every package is linked at runtime.\n\n'
    + 'Sequoia and buffered-reader are used under LGPL-2.0-or-later. Exact library and application source and rebuild directions accompany the release source materials. MPL component source is supplied alongside it. Personal modification and reverse engineering for debugging library modifications are permitted.\n\n'
    + 'XMRig is separately obtained by explicit user request from upstream, GPL-3.0-or-later; see ember/licenses/XMRig-GPL-3.0.txt and ember/SOURCE_DELIVERY.md. No modified miner is supplied. Its 1% donation is separate from Ember\'s disclosed 19:1 active-time contribution; neither is a guaranteed payout fraction.\n\n'
    + dependencies.map(d => `- ${d.id}: ${d.license ?? 'UNRESOLVED'}; original notices in ${d.ecosystem === 'cargo' ? 'rust' : 'npm'}/; source identity in dependencies.json.`).join('\n') + '\n';
  fs.writeFileSync(path.join(notices, 'THIRD_PARTY_NOTICES.md'), noticeText);
  // The extracted application source can build the same Tauri notice resources.
  for (const file of files(notices)) copy(file, path.join(source, '.release/materials/notices', path.relative(notices, file)));
  copy(path.join(ROOT, 'legal/SOURCE_DELIVERY.md'), path.join(out, 'BUILD_AND_SOURCE.md'));
  const contents = fileIndex(out);
  const manifest = { schema: 1, version: readJson(path.join(ROOT, 'package.json')).version, target: policy.target,
    revision: run('git', ['rev-parse', 'HEAD']).trim(), dirty: !!run('git', ['status', '--porcelain', '--untracked-files=normal']).trim(),
    node: process.version, cargo: run('cargo', ['--version']).trim(), rustc: run('rustc', ['--version']).trim(),
    policySha256: sha256(fs.readFileSync(path.join(ROOT, 'legal/release-policy.json'))),
    snapshot: Object.fromEntries(snapshot.map(name => [name, sha256(fs.readFileSync(path.join(source, name)))])),
    missingNotices: missing, releaseGaps: releaseGaps(policy, missing), contents };
  json(path.join(out, 'manifest.json'), manifest);
  return manifest;
}

export function check(out = DEFAULT_OUT, release = false) {
  preparationMetadata();
  const manifest = readJson(path.join(out, 'manifest.json'));
  // Exclude only the manifest and optional later artifact receipt from its own index.
  const actual = fileIndex(out); delete actual['manifest.json']; delete actual['artifacts.json'];
  if (JSON.stringify(actual) !== JSON.stringify(manifest.contents)) throw new Error('Materials incomplete or altered');
  const currentFiles = sourceFiles(ROOT);
  if (JSON.stringify(currentFiles) !== JSON.stringify(Object.keys(manifest.snapshot))) throw new Error('Application source file set changed; regenerate materials');
  for (const [name, hash] of Object.entries(manifest.snapshot)) if (sha256(fs.readFileSync(path.join(ROOT, name))) !== hash) throw new Error(`Source changed since preparation: ${name}`);
  const policy = readJson(path.join(ROOT, 'legal/release-policy.json'));
  checkEngine(policy, fs.readFileSync(path.join(ROOT, 'src-tauri/src/mining/provisioner.rs'), 'utf8'));
  const gaps = releaseGaps(policy, manifest.missingNotices);
  if (release && (manifest.dirty || gaps.length || !exists(path.join(out, 'artifacts.json')))) throw new Error(`Release blocked: ${[...(manifest.dirty ? ['uncommitted source snapshot'] : []), ...gaps, ...(!exists(path.join(out, 'artifacts.json')) ? ['no final artifact association'] : [])].join('; ')}`);
  if (exists(path.join(out, 'artifacts.json'))) {
    const receipt = readJson(path.join(out, 'artifacts.json'));
    if (release && receipt.classification !== 'signed-release-candidate') throw new Error('Unsigned development artifacts cannot pass the release gate');
    if (receipt.materialsSha256 !== sha256(fs.readFileSync(path.join(out, 'manifest.json')))) throw new Error('Artifact/source association mismatch');
    for (const item of receipt.files) {
      const absolute = workspacePath(item.path);
      if (sha256(fs.readFileSync(absolute)) !== item.sha256) throw new Error(`Release artifact changed: ${item.path}`);
      if (release) verifyTrustedSignature(absolute, policy);
    }
    if (release && (receipt.files.length !== 2 || !receipt.files.some(f => f.role === 'application') || !receipt.files.some(f => f.role === 'installer'))) throw new Error('Both final application and installer signatures are required');
  }
  return { files: Object.keys(actual).length, releaseGaps: gaps };
}

function workspacePath(file) {
  const absolute = path.resolve(ROOT, file), relative = path.relative(ROOT, absolute);
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Artifact must be inside the workspace');
  return absolute;
}
function inspectWindowsFile(file) {
  const script = '$s=Get-AuthenticodeSignature -LiteralPath $env:EMBER_SIGNATURE_PATH; $v=[System.Diagnostics.FileVersionInfo]::GetVersionInfo($env:EMBER_SIGNATURE_PATH); [pscustomobject]@{status=$s.Status.ToString(); subject=$s.SignerCertificate.Subject; thumbprint=$s.SignerCertificate.Thumbprint; timestampSubject=$s.TimeStamperCertificate.Subject; productName=$v.ProductName; productVersion=$v.ProductVersion; fileVersion=$v.FileVersion; companyName=$v.CompanyName}|ConvertTo-Json -Compress';
  const env = { ...process.env, EMBER_SIGNATURE_PATH: file };
  // Windows PowerShell must resolve its own modules, not inherited PowerShell 7 modules.
  delete env.PSModulePath;
  return JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '$ErrorActionPreference="Stop"; ' + script], { windowsHide: true, encoding: 'utf8', env }));
}
export function requireSignature(info, signing) {
  if (info.status !== 'Valid' || !info.timestampSubject || !signing?.expectedSubject || info.subject !== signing.expectedSubject || !signing.certificateThumbprints?.some(t => t.toUpperCase() === info.thumbprint?.toUpperCase())) throw new Error('Trusted, timestamped signature from the approved publisher certificate is required');
}
function verifyTrustedSignature(file, policy) {
  requireSignature(inspectWindowsFile(file), policy.signing);
  const tool = process.env.EMBER_SIGNTOOL_PATH;
  if (!tool || !path.isAbsolute(tool)) throw new Error('Set EMBER_SIGNTOOL_PATH to the approved Windows SDK signtool.exe');
  run(tool, ['verify', '/pa', '/all', '/tw', file]);
}
function artifactEntry(file, role) {
  return { role, path: slash(path.relative(ROOT, file)), bytes: fs.statSync(file).size, sha256: sha256(fs.readFileSync(file)), windows: inspectWindowsFile(file) };
}

export function packageDevelopment(out = DEFAULT_OUT) {
  if (process.platform !== 'win32' || process.arch !== 'x64' || !run('rustc', ['-vV']).includes('host: x86_64-pc-windows-msvc')) throw new Error('Package on a Windows x64 MSVC host');
  if (path.resolve(out) !== DEFAULT_OUT) throw new Error('Packaging uses .release/materials so the configured notice resources match; archive old materials before preparing fresh ones');
  check(out);
  const { version } = preparationMetadata(), policy = readJson(path.join(ROOT, 'legal/release-policy.json'));
  const materialHash = sha256(fs.readFileSync(path.join(out, 'manifest.json')));
  const candidate = path.join(ROOT, '.release/artifacts', `${version}-${materialHash.slice(0, 12)}-unsigned-development`);
  if (exists(candidate)) throw new Error('Candidate already exists; preserve it and prepare a new source identity for another build');
  fs.mkdirSync(candidate, { recursive: true });
  const overlay = { bundle: { publisher: policy.publisher || DEV_PUBLISHER } };
  const overlayFile = path.join(candidate, 'build-config.json'); json(overlayFile, overlay);
  const started = Date.now();
  execFileSync(process.execPath, [path.join(ROOT, 'node_modules/@tauri-apps/cli/tauri.js'), 'build', '--bundles', 'nsis', '--ci', '--no-sign', '--config', overlayFile], { cwd: ROOT, windowsHide: true, stdio: 'inherit' });
  return finishDevelopment(out, candidate, started);
}

function finishDevelopment(out, candidate, started, compilation = null) {
  // Reject source edits while the compiler ran, before associating any output.
  const validated = check(out), materials = readJson(path.join(out, 'manifest.json'));
  const { version, config } = preparationMetadata(), policy = readJson(path.join(ROOT, 'legal/release-policy.json'));
  const materialHash = sha256(fs.readFileSync(path.join(out, 'manifest.json')));
  const overlay = readJson(path.join(candidate, 'build-config.json'));
  const targetDirectory = JSON.parse(run('cargo', ['metadata', '--manifest-path', 'src-tauri/Cargo.toml', '--no-deps', '--locked', '--offline', '--format-version', '1'])).target_directory;
  const releaseDirectory = workspacePath(path.join(targetDirectory, 'release'));
  const nsisDir = path.join(releaseDirectory, 'bundle/nsis');
  const installers = fs.readdirSync(nsisDir).filter(n => n.endsWith('.exe') && n.includes(`_${version}_`) && fs.statSync(path.join(nsisDir, n)).mtimeMs >= started - 2000);
  if (installers.length !== 1) throw new Error('Expected one freshly generated NSIS installer');
  const app = path.join(candidate, `Ember_${version}_x64-UNSIGNED-DEVELOPMENT.exe`);
  const installer = path.join(candidate, `Ember_${version}_x64-UNSIGNED-DEVELOPMENT-setup.exe`);
  copy(path.join(releaseDirectory, 'ember.exe'), app); copy(path.join(nsisDir, installers[0]), installer);
  const entries = [artifactEntry(app, 'application'), artifactEntry(installer, 'installer')];
  if (entries.some(e => e.windows.status !== 'NotSigned')) throw new Error('Development packaging expected unsigned outputs; inspect signatures before proceeding');
  const archive = path.join(candidate, `Ember_${version}_source-materials.tgz`);
  run('tar', ['-czf', archive, '-C', path.dirname(out), path.basename(out)]);
  copy(path.join(ROOT, 'docs/RELEASE_NOTES.md'), path.join(candidate, 'RELEASE_NOTES.md'));
  fs.writeFileSync(path.join(candidate, 'NOT_FOR_DISTRIBUTION.txt'), 'UNSIGNED DEVELOPMENT ONLY. No installer/native/security-product qualification or distribution approval. Licensing/publisher gates remain open. Never upload these artifacts.\n');
  const payload = files(candidate).map(file => ({ name: path.basename(file), bytes: fs.statSync(file).size, sha256: sha256(fs.readFileSync(file)) }));
  const manifest = { schema: 1, classification: 'unsigned-development', distributable: false, productName: config.productName, identifier: config.identifier, version, target: materials.target, revision: materials.revision, dirty: materials.dirty, publisher: overlay.bundle.publisher, ownerPublisherConfigured: !!policy.publisher, materialsSha256: materialHash, dependencyInventorySha256: sha256(fs.readFileSync(path.join(out, 'notices/dependencies.json'))), artwork: { rights: policy.artworkRights, manifests: Object.fromEntries(['src/workshopScene.json', 'src/livingCoreManifest.json', 'scripts/workshop-compositions.json', 'docs/design/lw02a-assets.json'].map(f => [f, sha256(fs.readFileSync(path.join(ROOT, f)))])) }, build: { node: materials.node, cargo: materials.cargo, rustc: materials.rustc, command: 'tauri build --bundles nsis --ci --no-sign --config build-config.json' }, binaries: entries, payload, releaseGaps: validated.releaseGaps };
  if (compilation) manifest.build.reusedCompilation = compilation;
  json(path.join(candidate, 'artifact-manifest.json'), manifest);
  fs.writeFileSync(path.join(candidate, 'SHA256SUMS'), [...payload.map(p => `${p.sha256}  ${p.name}`), `${sha256(fs.readFileSync(path.join(candidate, 'artifact-manifest.json')))}  artifact-manifest.json`].join('\n') + '\n');
  json(path.join(out, 'artifacts.json'), { classification: 'unsigned-development', materialsSha256: materialHash, files: entries });
  console.log(`Local unsigned development artifacts: ${candidate}\nNOT FOR DISTRIBUTION. No application or installer was launched.`);
  return candidate;
}

export function requireSameCompiledInputs(previous, current) {
  const noncompiled = new Set(['scripts/release-materials.mjs', 'scripts/release-materials.test.mjs', 'docs/DISTRIBUTION.md']);
  for (const name of new Set([...Object.keys(previous), ...Object.keys(current)])) {
    if (!noncompiled.has(name) && previous[name] !== current[name]) throw new Error(`Rebuild required: compiled input changed: ${name}`);
  }
}

// Recover a postprocessing failure only; never substitute stale application inputs.
export function resumeDevelopment(out, previousOut, previousCandidate) {
  if (path.resolve(out) !== DEFAULT_OUT) throw new Error('Recovery requires default materials');
  previousOut = workspacePath(previousOut); previousCandidate = workspacePath(previousCandidate);
  check(out);
  const previous = readJson(path.join(previousOut, 'manifest.json'));
  const actual = fileIndex(previousOut); delete actual['manifest.json']; delete actual['artifacts.json'];
  if (JSON.stringify(actual) !== JSON.stringify(previous.contents)) throw new Error('Previous compilation materials changed');
  const current = readJson(path.join(out, 'manifest.json'));
  requireSameCompiledInputs(previous.snapshot, current.snapshot);
  const oldHash = sha256(fs.readFileSync(path.join(previousOut, 'manifest.json')));
  if (path.basename(previousCandidate) !== `${previous.version}-${oldHash.slice(0, 12)}-unsigned-development`) throw new Error('Previous candidate/source identity mismatch');
  const { version } = preparationMetadata(), policy = readJson(path.join(ROOT, 'legal/release-policy.json'));
  const overlay = readJson(path.join(previousCandidate, 'build-config.json'));
  if (JSON.stringify(overlay) !== JSON.stringify({ bundle: { publisher: policy.publisher || DEV_PUBLISHER } })) throw new Error('Build overlay changed; rebuild required');
  const target = JSON.parse(run('cargo', ['metadata', '--manifest-path', 'src-tauri/Cargo.toml', '--no-deps', '--locked', '--offline', '--format-version', '1'])).target_directory;
  for (const [name, built] of [[`Ember_${version}_x64-UNSIGNED-DEVELOPMENT.exe`, 'ember.exe'], [`Ember_${version}_x64-UNSIGNED-DEVELOPMENT-setup.exe`, `bundle/nsis/Ember_${version}_x64-setup.exe`]]) {
    if (sha256(fs.readFileSync(path.join(previousCandidate, name))) !== sha256(fs.readFileSync(workspacePath(path.join(target, 'release', built))))) throw new Error('Compiled output changed; rebuild required');
  }
  const hash = sha256(fs.readFileSync(path.join(out, 'manifest.json')));
  const candidate = path.join(ROOT, '.release/artifacts', `${version}-${hash.slice(0, 12)}-unsigned-development`);
  if (exists(candidate)) throw new Error('Recovery candidate already exists');
  json(path.join(candidate, 'build-config.json'), overlay);
  copy(path.join(previousOut, 'manifest.json'), path.join(candidate, 'compilation-materials.json'));
  return finishDevelopment(out, candidate, fs.statSync(path.join(previousCandidate, 'build-config.json')).mtimeMs, { materialsSha256: oldHash, reason: 'Postprocessing recovery; compiled inputs and copied binary hashes verified unchanged. Only local packaging tooling/documentation may differ.' });
}

export function checkArtifacts(candidate) {
  const manifest = readJson(path.join(candidate, 'artifact-manifest.json'));
  for (const item of manifest.payload) if (sha256(fs.readFileSync(path.join(candidate, item.name))) !== item.sha256) throw new Error(`Candidate payload changed: ${item.name}`);
  if (manifest.materialsSha256 !== sha256(fs.readFileSync(path.join(DEFAULT_OUT, 'manifest.json')))) throw new Error('Candidate source-material association changed');
  for (const binary of manifest.binaries) if (sha256(fs.readFileSync(workspacePath(binary.path))) !== binary.sha256) throw new Error('Candidate binary changed');
  return { classification: manifest.classification, distributable: false, payloadFiles: manifest.payload.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command = 'check', output, ...artifacts] = process.argv.slice(2);
    const out = output ? path.resolve(output) : DEFAULT_OUT;
    if (command === 'prepare') { const result = prepare(out); console.log(`Prepared local materials: ${out}\n${result.releaseGaps.length} unresolved compliance decisions; not a public release approval.`); }
    else if (command === 'check' || command === 'release-check') console.log(JSON.stringify(check(out, command === 'release-check'), null, 2));
    else if (command === 'package-dev') packageDevelopment(out);
    else if (command === 'finish-dev') {
      if (artifacts.length !== 2) throw new Error('Supply previous materials and previous candidate directories');
      resumeDevelopment(out, ...artifacts);
    }
    else if (command === 'artifacts-check') console.log(JSON.stringify(checkArtifacts(out), null, 2));
    else if (command === 'bind') {
      check(out);
      const policy = readJson(path.join(ROOT, 'legal/release-policy.json'));
      if (releaseGaps(policy, readJson(path.join(out, 'manifest.json')).missingNotices).length) throw new Error('Resolve legal, publisher and signing decisions before binding qualified artifacts');
      if (artifacts.length !== 2) throw new Error('Supply final signed application and NSIS installer paths, in that order');
      const entries = artifacts.map((file, i) => { const absolute = workspacePath(file); verifyTrustedSignature(absolute, policy); return artifactEntry(absolute, i ? 'installer' : 'application'); });
      json(path.join(out, 'artifacts.json'), { classification: 'signed-release-candidate', materialsSha256: sha256(fs.readFileSync(path.join(out, 'manifest.json'))), files: entries });
      console.log('Recorded artifact hashes against source materials. This is an association receipt, not proof of reproducible binaries or publication approval.');
    } else throw new Error('Use prepare, check, package-dev, finish-dev, artifacts-check, bind or release-check');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
