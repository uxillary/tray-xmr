import { MILESTONES } from './workshopProgress.mjs';

export const COSMETICS_KEY = 'ember.workshopAppearance';
export const DEFAULT_COSMETICS = Object.freeze({version:1,theme:'amberlit-foundry',accessory:null,plaque:'milestone-display'});
const room = ['amberlit-foundry'];
const plaquePreview = marks => ({kind:'plaque',marks});
const compatibility = {scenes:room,canvas:[320,144],slot:'wall-plaque'};

/** Only approved complete compositions may be available themes. A ready source
 * plate alone is insufficient. Plaques reuse VA05's existing vector artwork. */
export const COSMETIC_CATALOGUE = Object.freeze([
  {id:'amberlit-foundry',name:'Amberlit Foundry',category:'theme',description:'Your warm copper workshop, with its registered wheel and crystal cradle.',
    preview:{kind:'scene',file:'fallback.png'},runtime:{kind:'scene',sceneId:'amberlit-foundry'},compatibility:{scenes:room,canvas:[320,144]},unlock:null,availability:'available',slot:'theme',source:'VA03 owner-approved composition'},
  {id:'milestone-display',name:'Living collection plaque',category:'decoration',description:'Brass marks follow your collected milestones. Quiet until your first light.',
    preview:plaquePreview(4),runtime:{kind:'plaque',marks:'progress'},compatibility,unlock:null,availability:'available',slot:'plaque',source:'VA05 room plaque'},
  {id:'brass-spark',name:'Brass spark',category:'decoration',description:'One small brass spark to make the workshop your own.',
    preview:plaquePreview(1),runtime:{kind:'plaque',marks:1},compatibility,unlock:null,availability:'available',slot:'plaque',source:'VA05 brass mark'},
  ...MILESTONES.map(m=>({id:`reward-${m.id}`,name:m.name,category:'collectible',description:`Display the ${m.name} keepsake on your workshop wall.`,
    preview:plaquePreview(m.stage+1),runtime:{kind:'plaque',marks:m.stage+1},compatibility,unlock:m.id,availability:'available',slot:'plaque',source:'VA05 verified milestones'})),
  {id:'copper-helmet',name:'Copper mining helmet',category:'accessory',description:'Awaiting compositable artwork with pose and directional anchors.',
    preview:{kind:'unavailable'},runtime:null,compatibility:{scenes:room,clips:[],poses:[],directions:[],ordering:'foreground'},unlock:null,availability:'unavailable',slot:'accessory',source:'EA10 concept; no validated runtime layers'},
]);

export const cosmeticItem = id => COSMETIC_CATALOGUE.find(item=>item.id===id);
export function cosmeticStatus(item,earned,sceneId='amberlit-foundry') {
  if(!item || item.availability!=='available' || !item.runtime)return 'unavailable';
  if(!item.compatibility.scenes.includes(sceneId))return 'incompatible';
  // Accessories must opt into each supported clip/pose/direction. No static
  // artwork is attached to arbitrary character frames as an implicit fallback.
  if(item.category==='accessory' && (!item.compatibility.clips?.length || !item.compatibility.poses?.length || !item.compatibility.directions?.length))return 'incompatible';
  return item.unlock&&!earned.includes(item.unlock)?'locked':'available';
}
export function validateCosmetics(value) {
  const id = v => typeof v==='string'&&v.length>0&&v.length<=100;
  if(!value || value.version!==1 || !id(value.theme) || !(value.accessory===null||id(value.accessory)) || !(value.plaque===null||id(value.plaque)))throw new Error('Unsupported appearance');
  return {version:1,theme:value.theme,accessory:value.accessory,plaque:value.plaque};
}
export function resolveCosmetics(value,earned=[],sceneId='amberlit-foundry') {
  const selection={...DEFAULT_COSMETICS},issues=[];
  if(cosmeticStatus(cosmeticItem(selection.plaque),earned,sceneId)!=='available')selection.plaque=null;
  for(const slot of ['theme','accessory','plaque']){
    const id=value[slot],item=cosmeticItem(id);
    if(id===null&&slot!=='theme'){selection[slot]=null;continue;}
    if(item?.slot===slot&&cosmeticStatus(item,earned,sceneId)==='available')selection[slot]=id;
    else issues.push('A saved cosmetic is missing, locked or incompatible. A safe default is shown; your selection is retained.');
  }
  return {selection,issues:[...new Set(issues)]};
}
export function plaqueMarks(selection,earned) {
  const item=cosmeticItem(selection.plaque);
  if(item?.runtime?.kind!=='plaque')return 0;
  return item.runtime.marks==='progress'?earned.reduce((marks,id)=>Math.max(marks,(MILESTONES.find(m=>m.id===id)?.stage??-1)+1),0):item.runtime.marks;
}
export function readCosmetics(storage) {
  try {
    storage??=globalThis.localStorage;
    const raw=storage.getItem(COSMETICS_KEY);
    return {selection:raw===null?{...DEFAULT_COSMETICS}:validateCosmetics(JSON.parse(raw)),blocked:false,error:null};
  }catch{return {selection:{...DEFAULT_COSMETICS},blocked:true,error:'Saved appearance could not be read. Existing data is preserved; changes are session-only.'};}
}
export function saveCosmetics(selection,storage) {
  try{storage??=globalThis.localStorage;storage.setItem(COSMETICS_KEY,JSON.stringify(validateCosmetics(selection)));return true;}catch{return false;}
}
