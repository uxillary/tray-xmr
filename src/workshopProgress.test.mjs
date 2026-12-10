import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyProgress,progressCursor,observeProgress,readProgress,saveProgress,validateProgress,progressStage,MILESTONES,PROGRESS_KEY} from './workshopProgress.mjs';

const sample=(time,uptime,extra={})=>({state:'mining',startupStage:null,processId:42,telemetryFreshness:'fresh',telemetry:{sampleTimeUnixMs:time,uptimeSeconds:uptime,shortHashrate:128,paused:false},telemetryScope:{processRunId:'process-1',miningSessionId:'session-1',destination:'userWallet',resultCountersReliable:true},...extra});
function run(){let ledger=emptyProgress(),cursor=progressCursor(ledger);return {get ledger(){return ledger;},step(s,options={}){const next=observeProgress(ledger,cursor,s,{now:s?.telemetry?.sampleTimeUnixMs??100000,...options});ledger=next.ledger;cursor=next.cursor;return ledger;},reload(){cursor=progressCursor(ledger);}};}

test('fresh evidence credits conservative spans once, with no startup baseline credit',()=>{
  const r=run();r.step(sample(100000,100));assert.equal(r.ledger.observedMs,0);
  r.step(sample(102000,102));assert.equal(r.ledger.observedMs,2000);assert.equal(r.ledger.earned[0].id,'first-light');
  r.step(sample(102000,102));r.step(sample(101000,101));assert.equal(r.ledger.observedMs,2000);
  r.step(sample(104500,104));assert.equal(r.ledger.observedMs,4000,'fractional sampling cannot overstate engine time');
});
test('unavailable, stale, missing, paused, zero and wrong destination never credit',()=>{
  for(const invalidate of [s=>({...s,state:'stopped'}),s=>({...s,telemetryFreshness:'stale'}),s=>({...s,telemetry:null}),s=>({...s,startupStage:'waitingForMiner'}),s=>({...s,telemetry:{...s.telemetry,paused:true}}),s=>({...s,telemetry:{...s.telemetry,shortHashrate:0}}),s=>({...s,telemetryScope:{...s.telemetryScope,destination:'developerContribution'}}),s=>({...s,telemetryScope:{...s.telemetryScope,resultCountersReliable:false}}),s=>({...s,telemetryScope:null})]){
    const r=run();r.step(sample(100000,100));r.step(invalidate(sample(102000,102)));r.step(sample(104000,104));assert.equal(r.ledger.observedMs,0);
    r.step(sample(106000,106));assert.equal(r.ledger.observedMs,2000);
  }
  const r=run();r.step(sample(100000,100));r.step(sample(102000,102),{unavailable:true});assert.equal(r.ledger.observedMs,0);
});
test('no catch-up across long gaps, process/session changes, bad clocks or implausible uptime',()=>{
  for(const second of [sample(140000,140),sample(102000,102,{telemetryScope:{processRunId:'process-2',miningSessionId:'session-1',destination:'userWallet',resultCountersReliable:true}}),sample(102000,140),sample(102000,102,{telemetryScope:{processRunId:'process-1',miningSessionId:'session-2',destination:'userWallet',resultCountersReliable:true}})]){
    const r=run();r.step(sample(100000,100));r.step(second);assert.equal(r.ledger.observedMs,0);
  }
  const r=run();r.step(sample(100000,100));r.step(sample(102000,102),{now:110000});assert.equal(r.ledger.observedMs,0);
  r.step(sample(112000,112),{now:111000});assert.equal(r.ledger.observedMs,0);
});
test('uptime regressions block the same process even across reload until a new run',()=>{
  const r=run();r.step(sample(100000,100));r.step(sample(102000,99));r.reload();r.step(sample(104000,104));r.step(sample(106000,106));assert.equal(r.ledger.observedMs,0);
  const scope={processRunId:'new-process',miningSessionId:'session-1',destination:'userWallet',resultCountersReliable:true};
  r.step(sample(108000,1,{telemetryScope:scope}));r.step(sample(110000,3,{telemetryScope:scope}));assert.equal(r.ledger.observedMs,2000);
});
test('reload and invalid gaps retain a high-water checkpoint without replaying old observations',()=>{
  const r=run();r.step(sample(100000,100));r.step(sample(102000,102));r.reload();r.step(sample(101000,101));r.step(sample(102000,102));r.step(sample(104000,104));assert.equal(r.ledger.observedMs,2000);
  r.step(sample(106000,106));assert.equal(r.ledger.observedMs,4000);
  r.step(null);r.step(sample(104000,104));r.step(sample(106000,106));r.step(sample(108000,108));assert.equal(r.ledger.observedMs,4000);
});
test('milestones are persistent once-only cosmetics; stopping never removes them',()=>{
  const r=run();let t=100000,up=100;r.step(sample(t,up));
  for(let i=0;i<3600;i++){t+=10000;up+=10;r.step(sample(t,up));}
  assert.equal(progressStage(r.ledger),3);assert.equal(r.ledger.earned.length,4);
  r.step({...sample(t,up),state:'stopped'});assert.equal(progressStage(r.ledger),3);
  assert.deepEqual(validateProgress(JSON.parse(JSON.stringify(r.ledger))),r.ledger);
});
test('versioned storage rejects corruption without writing and exposes save failures',()=>{
  let raw=null,writes=0;const storage={getItem(){return raw;},setItem(key,value){assert.equal(key,PROGRESS_KEY);raw=value;writes++;}};
  assert.equal(readProgress(storage).blocked,false);assert.ok(saveProgress(emptyProgress(),storage));assert.equal(readProgress(storage).ledger.observedMs,0);
  for(const value of ['{bad',JSON.stringify({version:99}),JSON.stringify({...emptyProgress(),observedMs:-1}),JSON.stringify({...emptyProgress(),observedMs:MILESTONES[1].requiredMs})]){
    raw=value;const before=writes;assert.equal(readProgress(storage).blocked,true);assert.equal(raw,value);assert.equal(before,writes);
  }
  assert.equal(saveProgress(emptyProgress(),{setItem(){throw new Error('quota');}}),false);
});
