import { telemetryFoundation } from './telemetryFoundation.mjs';

export const PROGRESS_KEY = 'ember.workshopProgress';
export const MILESTONES = Object.freeze([
  {id:'first-light',name:'First light',requiredMs:1000,stage:0},
  {id:'workshop',name:'The Workshop',requiredMs:15*60000,stage:1},
  {id:'foundry',name:'The Foundry',requiredMs:2*3600000,stage:2},
  {id:'core',name:'The Core',requiredMs:8*3600000,stage:3},
]);
export const STAGE_NAMES = Object.freeze(['The Spark','The Workshop','The Foundry','The Core']);
export const emptyProgress = () => ({version:1,observedMs:0,earned:[],checkpoint:null});
const integer = n => Number.isSafeInteger(n) && n>=0;
const checkpointValid = p => p===null || p && typeof p.key==='string' && p.key.length>0 && p.key.length<=600 && integer(p.time) && integer(p.uptime) && typeof p.blocked==='boolean';

export function validateProgress(value) {
  if(!value || value.version!==1 || !integer(value.observedMs) || !Array.isArray(value.earned) || !checkpointValid(value.checkpoint))throw new Error('Saved workshop progress is unsupported or damaged');
  const expected=MILESTONES.filter(m=>value.observedMs>=m.requiredMs);
  if(value.earned.length!==expected.length || expected.some(m=>value.earned.filter(e=>e?.id===m.id&&integer(e.at)).length!==1))throw new Error('Saved milestone records are inconsistent');
  return {version:1,observedMs:value.observedMs,earned:expected.map(m=>({id:m.id,at:value.earned.find(e=>e.id===m.id).at})),checkpoint:value.checkpoint?{...value.checkpoint}:null};
}

export function readProgress(storage) {
  try {
    storage ??= globalThis.localStorage;
    const raw=storage.getItem(PROGRESS_KEY);
    return {ledger:raw===null?emptyProgress():validateProgress(JSON.parse(raw)),error:null,blocked:false};
  }catch{return {ledger:emptyProgress(),error:'Saved workshop progress could not be read. Existing data is preserved; new progress is not being saved.',blocked:true};}
}
export function saveProgress(ledger,storage) {
  try {storage ??= globalThis.localStorage;storage.setItem(PROGRESS_KEY,JSON.stringify(validateProgress(ledger)));return true;}catch{return false;}
}
export const progressStage = ledger => MILESTONES.reduce((stage,m)=>ledger.earned.some(e=>e.id===m.id)?Math.max(stage,m.stage):stage,0);
export const progressCursor = ledger => ({point:ledger.checkpoint,baseline:true});

/** Conservative spans between fresh native observations. No clock
 * timer, catch-up, result rewards or claimed complete mining-time accounting. */
export function observeProgress(ledger,cursor,session,{now=Date.now(),unavailable=false}={}) {
  const foundation=telemetryFoundation(session,null,{now,unavailable});
  const scope=foundation.scope,t= session?.telemetry;
  const id=value=>typeof value==='string'&&value.length>0&&value.length<=128;
  const valid=foundation.freshness==='fresh' && t?.paused===false && Number.isFinite(t.shortHashrate)&&t.shortHashrate>0
    && scope?.destination==='userWallet'&&scope.resultCountersReliable===true&&id(scope.processRunId)&&id(scope.miningSessionId)
    && integer(t.uptimeSeconds)&&Number.isSafeInteger(session.processId)&&session.processId>0;
  if(!valid)return {ledger,cursor:{point:cursor.point?.blocked?cursor.point:null,baseline:true}};
  const point={key:JSON.stringify([scope.processRunId,scope.miningSessionId]),time:foundation.sampleTimeUnixMs,uptime:t.uptimeSeconds,blocked:false};
  const old=cursor.point??ledger.checkpoint;
  if(old?.key===point.key && (old.blocked || point.time<=old.time))return {ledger,cursor};
  if(old?.key===point.key && point.uptime<old.uptime){
    const blocked={...old,blocked:true};return {ledger:{...ledger,checkpoint:blocked},cursor:{point:blocked,baseline:true}};
  }
  let credit=0;
  if(!cursor.baseline && old?.key===point.key){
    const elapsed=point.time-old.time,engine=(point.uptime-old.uptime)*1000;
    if(elapsed>0&&elapsed<=15000&&engine>0&&engine<=15000&&Math.abs(engine-elapsed)<=1500)credit=Math.min(elapsed,engine);
  }
  const observedMs=Math.min(Number.MAX_SAFE_INTEGER,ledger.observedMs+credit);
  const earned=[...ledger.earned];
  for(const m of MILESTONES)if(observedMs>=m.requiredMs&&!earned.some(e=>e.id===m.id))earned.push({id:m.id,at:point.time});
  return {ledger:{version:1,observedMs,earned,checkpoint:point},cursor:{point,baseline:false}};
}
