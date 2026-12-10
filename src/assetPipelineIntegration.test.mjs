import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
test('staged reference bundle preserves renderer geometry, phases, held sequences and contact timing',()=>{
  const scene=read('./workshopScene.json');
  const staged=read('../.asset-pipeline/reference/workshopScene.json');
  const report=read('../.asset-pipeline/reference/report.json');
  assert.equal(report.assets,17);assert.ok(report.comparisons.every(r=>r.visiblePixelsAndAlphaIdentical));
  assert.equal(report.sourceRebuiltAssets,17);assert.ok(report.sourceComparisons.every(r=>r.pixelsAndAlphaIdentical));
  assert.deepEqual({...staged,basePath:scene.basePath},scene);
  const legacy=read('../.asset-pipeline/reference/livingCoreManifest.json');
  assert.deepEqual(legacy,read('./livingCoreManifest.json'));
  for(const clip of Object.values(staged.character.clips)){
    const bytes=readFileSync(new URL(clip.file.startsWith('/')?'../public'+clip.file:'../'+staged.basePath.slice(1)+clip.file,import.meta.url));
    assert.equal(bytes.readUInt32BE(16),clip.width*clip.frames);assert.equal(bytes.readUInt32BE(20),clip.height);
    for(let tick=0;tick<96;tick++){
      const frame=clip.sequence[(clip.mode==='pose'?tick%4:Math.floor(tick*250/clip.frameMs))%clip.sequence.length];
      assert.ok(frame>=0&&frame<clip.frames);
    }
  }
});
