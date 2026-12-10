import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {COSMETIC_CATALOGUE as catalogue,COSMETICS_KEY,DEFAULT_COSMETICS,cosmeticItem,cosmeticStatus,validateCosmetics,resolveCosmetics,plaqueMarks,readCosmetics,saveCosmetics} from './workshopCosmetics.mjs';
import {MILESTONES,PROGRESS_KEY} from './workshopProgress.mjs';

const scene=JSON.parse(readFileSync(new URL('./workshopScene.json',import.meta.url)));
const allEarned=MILESTONES.map(m=>m.id);
const storage=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};

test('catalogue provides complete stable metadata, explicit compatibility and verified milestone requirements',()=>{
  assert.equal(new Set(catalogue.map(c=>c.id)).size,catalogue.length);
  for(const item of catalogue){
    for(const field of ['id','name','category','description','preview','compatibility','availability','slot','source'])assert.ok(item[field],`${item.id}: ${field}`);
    assert.ok('runtime' in item && 'unlock' in item);
    if(item.unlock)assert.ok(allEarned.includes(item.unlock));
  }
  assert.equal(cosmeticStatus(cosmeticItem('copper-helmet'),allEarned),'unavailable');
  const incompatible={...cosmeticItem('brass-spark'),compatibility:{scenes:['another-room']}};
  assert.equal(cosmeticStatus(incompatible,allEarned),'incompatible');
  assert.equal(resolveCosmetics(DEFAULT_COSMETICS,allEarned,'another-room').selection.plaque,null,'an incompatible room must not inherit the default wall plaque');
  assert.equal(cosmeticStatus({...cosmeticItem('copper-helmet'),availability:'available',runtime:{kind:'accessory'}},allEarned),'incompatible');
});

test('only the approved complete theme is exposed; plaque is outside walking, machinery and interaction areas with no added asset budget',()=>{
  const themes=catalogue.filter(c=>c.category==='theme'&&c.availability==='available');
  assert.deepEqual(themes.map(t=>t.runtime.sceneId),[scene.id]);
  assert.equal(scene.approval.ownerApproved,true);
  assert.deepEqual(themes[0].compatibility.canvas,[320,144]);
  assert.ok(scene.geometry&&scene.layers&&scene.character&&scene.contact&&scene.recoveryFallback);
  const {x,y}=scene.progressionDisplay;
  assert.ok(x>=0&&x+30<=320&&y>=0&&y+9<scene.geometry.groundY-32,'wall anchor clears every character frame and walking corridor');
  const machinery=scene.layers.find(l=>l.id==='machinery');
  assert.ok(x>=machinery.x+machinery.width||x+30<=machinery.x);
  assert.ok(x+30<scene.contact[0]);
  const files=new Set([scene.fallback,...Object.values(scene.baseAssets).map(a=>a.file),...scene.layers.map(l=>l.file),...Object.values(scene.character.clips).map(c=>c.file)]);
  const total=[...files].reduce((sum,file)=>sum+statSync(new URL('../public'+(file.startsWith('/')?file:scene.basePath+file),import.meta.url)).size,0);
  assert.ok(total<=300000,`${total} bytes must remain under 300000`);
  for(const c of catalogue.filter(c=>c.availability==='available'&&c.category!=='theme'))assert.equal(c.preview.kind,'plaque','shared VA05 vector needs no additional images');
});

test('locked rewards never render, then unlock from existing milestones without fabricating activity',()=>{
  for(const m of MILESTONES){
    const item=cosmeticItem(`reward-${m.id}`),selection={...DEFAULT_COSMETICS,plaque:item.id};
    assert.equal(cosmeticStatus(item,[]),'locked');
    assert.equal(resolveCosmetics(selection,[]).selection.plaque,'milestone-display');
    assert.equal(plaqueMarks(resolveCosmetics(selection,[]).selection,[]),0);
    assert.equal(resolveCosmetics(selection,[m.id]).selection.plaque,item.id);
    assert.equal(plaqueMarks(selection,[m.id]),m.stage+1);
  }
  assert.equal(plaqueMarks(DEFAULT_COSMETICS,allEarned),4);
  assert.equal(plaqueMarks({...DEFAULT_COSMETICS,plaque:null},allEarned),0);
});

test('appearance round trips independently and missing/removed selections remain recoverable',()=>{
  const store=storage();store.setItem(PROGRESS_KEY,'owned-progress');store.setItem('ember.preferences','owned-settings');
  const selection={...DEFAULT_COSMETICS,plaque:'brass-spark'};
  assert.ok(saveCosmetics(selection,store));assert.deepEqual(readCosmetics(store).selection,selection);
  assert.equal(store.getItem(PROGRESS_KEY),'owned-progress');assert.equal(store.getItem('ember.preferences'),'owned-settings');
  const old={...selection,theme:'removed-room',plaque:'removed-item',accessory:'copper-helmet'};
  store.setItem(COSMETICS_KEY,JSON.stringify(old));const loaded=readCosmetics(store);
  assert.deepEqual(loaded.selection,old);assert.equal(loaded.blocked,false);
  assert.deepEqual(resolveCosmetics(loaded.selection,allEarned).selection,DEFAULT_COSMETICS);
  assert.equal(resolveCosmetics(loaded.selection,allEarned).issues.length,1);
  assert.deepEqual(JSON.parse(store.getItem(COSMETICS_KEY)),old,'fallback alone never overwrites stored intent');
  assert.deepEqual(validateCosmetics({...selection,wallet:'never persist',threads:99}),selection);
});

test('corrupt/future storage is preserved and denied storage degrades without throwing',()=>{
  const store=storage();
  for(const raw of ['bad-json',JSON.stringify({...DEFAULT_COSMETICS,version:2}),JSON.stringify({...DEFAULT_COSMETICS,plaque:[]})]){
    store.setItem(COSMETICS_KEY,raw);const read=readCosmetics(store);
    assert.equal(read.blocked,true);assert.ok(read.error);assert.equal(store.getItem(COSMETICS_KEY),raw);
    assert.deepEqual(read.selection,DEFAULT_COSMETICS);
  }
  assert.equal(readCosmetics({getItem(){throw Error('denied');}}).blocked,true);
  assert.equal(saveCosmetics(DEFAULT_COSMETICS,{setItem(){throw Error('quota');}}),false);
});
