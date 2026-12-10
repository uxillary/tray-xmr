import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {staticWorkshopPose,stepWorkshop,workshopNeedsAnimation} from './workshopBehaviour.mjs';
import {livingCoreState} from './livingCoreState.mjs';

const recipe=JSON.parse(readFileSync(new URL('../scripts/workshop-compositions.json',import.meta.url),'utf8')).compositions[0];
const active=JSON.parse(readFileSync(new URL('./workshopScene.json',import.meta.url),'utf8'));
const view=state=>livingCoreState({session:{state,telemetryFreshness:'fresh',telemetry:{shortHashrate:128}}});
test('scene-defined anchors drive purposeful movement and bounded return without changing default behaviour',()=>{
  const g=recipe.geometry;
  let frame=staticWorkshopPose(view('ready'),g);frame.seed=73;
  const places=new Set();
  for(let i=0;i<1400;i++){
    frame=stepWorkshop(frame,view('mining'),250,3.6,.65,g);
    assert.ok(frame.x>=g.minX&&frame.x<=g.maxX);
    if(frame.phase==='tend')assert.equal(frame.x,g.anchors.cradle);
    if(frame.phase==='inspect')assert.equal(frame.x,g.anchors.cabinet);
    places.add(frame.x);
  }
  assert.ok(places.has(g.anchors.cradle));assert.ok(places.has(g.anchors.cabinet));
  let n=0;
  while(workshopNeedsAnimation(view('stopped'),frame,g)){
    frame=stepWorkshop(frame,view('stopped'),250,3.6,.65,g);
    assert.ok(++n<49,'return and finite settling terminate within 12 seconds');
  }
  assert.equal(frame.x,g.restX);
});

test('active scene has smooth bounded steps, deliberate turns and correct equipment facing',()=>{
  const g=active.geometry;
  let frame=staticWorkshopPose(view('ready'),g);const speeds=[];
  for(let i=0;i<60&&frame.x!==g.workX;i++){
    const previous=frame;frame=stepWorkshop(frame,view('starting'),250,3.6,.65,g);
    if(frame.phase==='walk')speeds.push(Math.abs(frame.x-previous.x));
  }
  assert.deepEqual(speeds.slice(0,3),[2,4,6]);assert.ok(speeds.at(-1)<=2);assert.equal(frame.x,g.workX);
  let turned=false;
  for(let i=0;i<3000;i++){
    const previous=frame;frame=stepWorkshop(frame,view('mining'),250,3.6,.65,g);
    if(frame.phase==='turn'){assert.equal(frame.x,previous.x);turned=true;}
    if(frame.phase==='walk')assert.equal(frame.facing,Math.sign(frame.x-previous.x));
    if(frame.phase==='inspect'){assert.equal(frame.facing,-1);assert.equal(frame.x,g.anchors.cabinet);}
    if(frame.phase==='tend'){assert.equal(frame.facing,1);assert.equal(frame.x,g.anchors.cradle);}
  }
  assert.ok(turned);
});

test('validated gentle intensity favours longer quiet work pauses without enabling idle work',()=>{
  const run=energy=>{
    let f=staticWorkshopPose(view('mining'),active.geometry);let pauseTicks=0;
    for(let i=0;i<5000;i++){
      f=stepWorkshop(f,view('mining'),250,3.6,energy,active.geometry);
      if(f.plan?.stage==='pause')pauseTicks++;
      assert.ok(!['sleep','look','stretch'].includes(f.phase));
    }
    return pauseTicks;
  };
  assert.ok(run(.45)>run(.95),'gentle work spends more visible time resting at a station');
});
