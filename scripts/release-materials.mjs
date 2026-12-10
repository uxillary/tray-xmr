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
  const allowed = /^(src\/|public\/|scripts\/|legal\/|src-tauri\/(src\/|icons\/|capabilities\/|tests\/|Cargo\.(toml|lock)$|build\.rs$|tauri\.conf\.json$)|LICENSE$|README\.md$|AGENTS\.md$|package(-lock)?\.json$|index\.html$|vite\.config\.ts$|tsconfig[^/]*\.json$)/;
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
  ];
}

export function prepare(out = DEFAULT_OUT) {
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
    if (receipt.materialsSha256 !== sha256(fs.readFileSync(path.join(out, 'manifest.json')))) throw new Error('Artifact/source association mismatch');
    for (const item of receipt.files) if (sha256(fs.readFileSync(path.join(ROOT, item.path))) !== item.sha256) throw new Error(`Release artifact changed: ${item.path}`);
  }
  return { files: Object.keys(actual).length, releaseGaps: gaps };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command = 'check', output, ...artifacts] = process.argv.slice(2);
    const out = output ? path.resolve(output) : DEFAULT_OUT;
    if (command === 'prepare') { const result = prepare(out); console.log(`Prepared local materials: ${out}\n${result.releaseGaps.length} unresolved compliance decisions; not a public release approval.`); }
    else if (command === 'check' || command === 'release-check') console.log(JSON.stringify(check(out, command === 'release-check'), null, 2));
    else if (command === 'bind') {
      check(out);
      if (!artifacts.length) throw new Error('Supply the final installer/executable paths built from this exact source snapshot');
      const entries = artifacts.map(file => { const absolute = path.resolve(file); const rel = path.relative(ROOT, absolute); if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Artifact must be inside the workspace'); return { path: slash(rel), sha256: sha256(fs.readFileSync(absolute)), bytes: fs.statSync(absolute).size }; });
      json(path.join(out, 'artifacts.json'), { materialsSha256: sha256(fs.readFileSync(path.join(out, 'manifest.json'))), files: entries });
      console.log('Recorded artifact hashes against source materials. This is an association receipt, not proof of reproducible binaries or publication approval.');
    } else throw new Error('Use prepare, check, bind or release-check');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
