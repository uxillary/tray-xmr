import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cargoChecksums, checkEngine, engineIdentity, releaseGaps, sha256, verifyIndex } from './release-materials.mjs';

test('source archive checksums remain associated with exact locked versions', () => {
  const lock = 'version = 4\n[[package]]\nname = "fixture"\nversion = "1.0"\nchecksum = "aaa"\n[[package]]\nname = "fixture"\nversion = "2.0"\nchecksum = "bbb"\n';
  assert.equal(cargoChecksums(lock).get('fixture-1.0'), 'aaa');
  assert.equal(cargoChecksums(lock).get('fixture-2.0'), 'bbb');
  assert.equal(cargoChecksums(lock).get('fixture-3.0'), undefined);
});

test('source completeness detects missing, changed and unexpected files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ember-source-fixture-'));
  try {
    fs.writeFileSync(path.join(dir, 'source.rs'), 'original');
    const index = { 'source.rs': sha256('original') };
    verifyIndex(dir, index);
    fs.writeFileSync(path.join(dir, 'source.rs'), 'changed');
    assert.throws(() => verifyIndex(dir, index), /missing, changed/);
    fs.unlinkSync(path.join(dir, 'source.rs'));
    assert.throws(() => verifyIndex(dir, index), /missing, changed/);
    fs.writeFileSync(path.join(dir, 'source.rs'), 'original');
    fs.writeFileSync(path.join(dir, 'unexpected'), 'not part of source');
    assert.throws(() => verifyIndex(dir, index), /unexpectedly added/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('engine pin and acquisition changes require fresh compliance review', () => {
  const xmrig = { version: '1', archive: 'x.zip', sha256: 'hash', signingFingerprint: 'key', revision: 'a'.repeat(40), model: 'user-direct-upstream-download', modified: false };
  const native = 'pub const VERSION: &str = "1"; const ARCHIVE: &str = "x.zip"; const ARCHIVE_SHA256: &str = "hash"; const SIGNING_FINGERPRINT: &str = "key";';
  checkEngine({ xmrig }, native);
  assert.throws(() => checkEngine({ xmrig: { ...xmrig, version: '2' } }, native), /review source/);
  assert.throws(() => checkEngine({ xmrig: { ...xmrig, model: 'bundled' } }, native), /new source-delivery review/);
  assert.throws(() => checkEngine({ xmrig: { ...xmrig, modified: true } }, native), /new source-delivery review/);
});

test('publication gate keeps legal decisions separate from generated material completeness', () => {
  const policy = { xmrig: { qualifiedAcquisitionReview: null }, artworkRights: { ownerConfirmed: true }, dependencyExceptions: [{ id: 'cx448', status: 'unresolved' }], publisher: null, initialTerritories: [] };
  const gaps = releaseGaps(policy, ['notice-fixture']);
  assert.ok(gaps.some(g => g.includes('cx448')));
  assert.ok(gaps.some(g => g.includes('notice-fixture')));
  assert.ok(gaps.some(g => g.includes('acquisition')));
  assert.ok(gaps.some(g => g.includes('Publisher')));
  assert.ok(!gaps.some(g => g.includes('artwork')));
  const reviewed = { ...policy, xmrig: { version: '1' } };
  reviewed.xmrig.qualifiedAcquisitionReview = { evidence: 'fixture-review', metadataSha256: engineIdentity(reviewed.xmrig) };
  assert.ok(!releaseGaps(reviewed).some(g => g.includes('acquisition')));
  reviewed.xmrig.version = '2';
  assert.ok(releaseGaps(reviewed).some(g => g.includes('acquisition')), 'old legal review cannot silently cover a new engine');
});
