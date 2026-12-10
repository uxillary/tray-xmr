import { useContext, useEffect, useRef, useState } from 'react';
import { WorkshopProgressContext } from '../hooks/useWorkshopProgress';
import { WorkshopAppearanceContext } from '../hooks/useWorkshopAppearance';
import { MILESTONES, STAGE_NAMES } from '../workshopProgress.mjs';
import { COSMETIC_CATALOGUE, DEFAULT_COSMETICS, cosmeticItem, cosmeticStatus, resolveCosmetics, type CosmeticCategory, type CosmeticItem, type CosmeticSelection } from '../workshopCosmetics.mjs';
import { WORKSHOP_THEMES } from '../workshopThemes';
import { sceneAssetUrl } from '../workshopComposition';
import { livingCoreState } from '../livingCoreState.mjs';
import { LivingCore } from './LivingCore';
import { WorkshopPlaque } from './WorkshopPlaque';
import { EmberIcon, MILESTONE_ICONS, type EmberIconKind } from './EmberIcon';
import './WorkshopProgress.css';

const duration=(ms:number)=>ms>=3600000?`${Math.floor(ms/360000)/10} h`:ms>=60000?`${Math.floor(ms/60000)} min`:`${Math.floor(ms/1000)} s`;
const categories:{id:CosmeticCategory;name:string;icon:EmberIconKind}[]=[{id:'theme',name:'Themes',icon:'workshop'},{id:'accessory',name:'Wardrobe',icon:'personalise'},{id:'decoration',name:'Decorations',icon:'spark'},{id:'collectible',name:'Collection',icon:'collection'}];
const previewView=livingCoreState({session:null});

function CosmeticPreview({item}:{item:CosmeticItem}) {
  const [failed,setFailed]=useState(false);
  if(item.unlock)return <EmberIcon kind={MILESTONE_ICONS[MILESTONES.findIndex(m=>m.id===item.unlock)]}/>;
  if(item.preview.kind==='plaque')return <WorkshopPlaque marks={item.preview.marks??1}/>;
  const scene=WORKSHOP_THEMES[item.runtime?.sceneId??''];
  if(!failed&&scene&&item.preview.file)return <img loading="lazy" src={sceneAssetUrl(scene,item.preview.file)} alt="" onError={()=>setFailed(true)}/>;
  return <span className="cosmetic-unavailable-art"><EmberIcon kind="lock"/></span>;
}

function MilestoneProgress() {
  const {ledger}=useContext(WorkshopProgressContext);
  const next=MILESTONES.find(m=>!ledger.earned.some(e=>e.id===m.id));
  return <section className="milestone-summary" aria-label="Workshop milestones">
    <ol className="milestone-stages">{MILESTONES.map((m,i)=>{
      const collected=ledger.earned.some(e=>e.id===m.id);
      return <li key={m.id} data-collected={collected} aria-current={next?.id===m.id?'step':undefined}>
        <EmberIcon kind={MILESTONE_ICONS[i]}/><span>{m.name}</span><small>{collected?'Collected':duration(m.requiredMs)}</small>
      </li>;
    })}</ol>
    {next?<><div className="milestone-reading"><span>{next.name}</span><span>{duration(ledger.observedMs)} / {duration(next.requiredMs)} observed</span></div>
      <meter min={0} max={next.requiredMs} value={Math.min(ledger.observedMs,next.requiredMs)} aria-label={`${next.name} observed active time`} aria-valuetext={`${duration(ledger.observedMs)} of ${duration(next.requiredMs)} observed active time`}/></>
      :<p>All four keepsakes collected · yours to display at any time.</p>}
  </section>;
}

export function WorkshopProgressButton(){
  const progress=useContext(WorkshopProgressContext),appearance=useContext(WorkshopAppearanceContext);
  const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),[open,setOpen]=useState(false);
  const closeButton=useRef<HTMLButtonElement>(null),previousEarned=useRef(progress.ledger.earned.length);
  const [unlockNotice,setUnlockNotice]=useState('');
  const [category,setCategory]=useState<CosmeticCategory>('decoration'),[selectedId,setSelectedId]=useState<string>(()=>appearance.selection.plaque??COSMETIC_CATALOGUE.find(c=>c.category==='decoration')?.id??'');
  const [draft,setDraft]=useState<CosmeticSelection>({...DEFAULT_COSMETICS}),[notice,setNotice]=useState('');
  const earned=progress.ledger.earned.map(e=>e.id),item=cosmeticItem(selectedId);
  const status=cosmeticStatus(item,earned,draft.theme);
  const changed=JSON.stringify(draft)!==JSON.stringify(appearance.selection);
  useEffect(()=>{
    if(progress.ledger.earned.length>previousEarned.current){
      const names=progress.ledger.earned.slice(previousEarned.current).map(e=>MILESTONES.find(m=>m.id===e.id)?.name).filter(Boolean);
      setUnlockNotice(`${names.join(', ')} collected · available in your workshop.`);
    }
    previousEarned.current=progress.ledger.earned.length;
  },[progress.ledger.earned]);
  useEffect(()=>{if(open)closeButton.current?.focus({preventScroll:true});},[open]);
  const show=()=>{
    setDraft({...appearance.selection});setNotice('');setOpen(true);
    if(dialog.current?.show)dialog.current.show();else dialog.current?.setAttribute('open','');
  };
  const close=()=>{dialog.current?.close?.();dialog.current?.removeAttribute('open');setOpen(false);trigger.current?.focus();};
  const choose=(next:CosmeticItem)=>{
    setSelectedId(next.id);setNotice('');
    if(cosmeticStatus(next,earned,draft.theme)==='available')setDraft(current=>({...current,[next.slot]:next.id}));
  };
  return <><button ref={trigger} className="workshop-progress-button" type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`Customise workshop · ${STAGE_NAMES[progress.stage]} · ${earned.length} of 4 collected`} title={progress.error??appearance.error??`${STAGE_NAMES[progress.stage]} · Your saved cosmetic workshop collection`} onClick={show}><EmberIcon kind="collection"/>Collection · {earned.length}/4{progress.error||appearance.error?' · not saved':''}</button>
    <span className="sr-only" role="status">{unlockNotice}</span>
    <dialog ref={dialog} className="workshop-progress-dialog" aria-labelledby="workshop-progress-title" onClose={()=>setOpen(false)} onCancel={e=>{e.preventDefault();close();}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();close();}}}>
      {open&&<><header><div><small>{STAGE_NAMES[progress.stage]} · Collected {earned.length}/4</small><h2 id="workshop-progress-title">Your workshop</h2></div><button ref={closeButton} type="button" onClick={close}>Close</button></header>
      <MilestoneProgress/>
      <div className="cosmetic-scene-preview" role="img" aria-label={`Appearance preview: ${cosmeticItem(draft.theme)?.name}, ${cosmeticItem(draft.plaque)?.name??'no wall decoration'}`}>
        <LivingCore view={previewView} reducedMotion cosmetics={draft}/>
        <small>{changed?'Preview · apply to keep':'Current appearance'}{progress.simulated?' · simulation':''}</small>
      </div>
      <nav className="cosmetic-categories" aria-label="Cosmetic categories">{categories.map(c=><button type="button" key={c.id} aria-pressed={category===c.id} onClick={()=>{setCategory(c.id);setSelectedId(COSMETIC_CATALOGUE.find(i=>i.category===c.id&&draft[i.slot]===i.id)?.id??COSMETIC_CATALOGUE.find(i=>i.category===c.id)?.id??'');}}><EmberIcon kind={c.icon}/>{c.name}</button>)}</nav>
      <div className="cosmetic-grid" aria-label={`${categories.find(c=>c.id===category)?.name} items`}>
        {COSMETIC_CATALOGUE.filter(c=>c.category===category&&(c.category!=='theme'||c.availability==='available'&&WORKSHOP_THEMES[c.runtime?.sceneId??''])).map(c=>{
          const state=cosmeticStatus(c,earned,draft.theme),equipped=appearance.selection[c.slot]===c.id;
          const previewing=changed&&draft[c.slot]===c.id;
          const label=previewing?'Preview':equipped?'Equipped':state==='locked'?'Locked':state==='available'?'Available':state==='incompatible'?'Incompatible':'Unavailable';
          return <button type="button" key={c.id} className="cosmetic-tile" data-status={state} data-equipped={equipped} data-preview={previewing} aria-pressed={selectedId===c.id} aria-label={`${c.name} · ${label}`} onClick={()=>choose(c)}>
            <span className="cosmetic-art"><CosmeticPreview item={c}/></span><strong>{c.name}</strong><small>{(equipped||previewing)&&<EmberIcon kind={previewing?'personalise':'check'}/>} {label}</small>
          </button>;
        })}
      </div>
      {item&&<div className="cosmetic-details"><strong>{item.name}</strong><p>{item.description}</p>
        {item.unlock&&<small>{earned.includes(item.unlock)?`Collected · ${new Date(progress.ledger.earned.find(e=>e.id===item.unlock)!.at).toLocaleDateString()}`:`Locked · ${duration(MILESTONES.find(m=>m.id===item.unlock)!.requiredMs)} observed active time`}</small>}
        {status==='unavailable'&&<small>Unavailable · the original Squish artwork stays in use.</small>}
      </div>}
      {category==='theme'&&<p>Amberlit Foundry is the approved environment. Other rooms await complete scene registration and owner approval.</p>}
      <div className="cosmetic-actions">
        <button type="button" disabled={!changed} onClick={()=>{const next=resolveCosmetics(draft,earned,draft.theme).selection;appearance.apply(next);setDraft(next);setNotice(progress.simulated?'Applied in this simulation only.':'Appearance applied.');}}>Apply appearance</button>
        {category!=='theme'&&<button type="button" onClick={()=>{setDraft(current=>({...current,[category==='accessory'?'accessory':'plaque']:null}));setNotice('');}}>Remove {category==='accessory'?'accessory':'wall decoration'}</button>}
        <button type="button" onClick={()=>{const defaults={...DEFAULT_COSMETICS};appearance.apply(defaults);setDraft(defaults);setNotice('Default appearance restored. Collected milestones are kept.');}}>Restore default</button>
      </div>
      <p className="cosmetic-feedback" role="status">{notice|| (changed?'Unsaved preview · Close discards changes.':'Stopping preserves your collection and appearance.')}</p>
      <details className="cosmetic-provenance"><summary>{duration(progress.ledger.observedMs)} observed active time · how collection works</summary>
        <p>{progress.simulated?'Simulated preview · nothing is saved.':'Local observations on this device · recorded since VA05.'} Only short intervals between fresh, positive readings for your wallet count. Missing readings, contribution intervals and time while closed are excluded. This is an observation record, not complete mining history.</p>
        <p>Cosmetics do not change mining performance or earnings.</p>
      </details>
      {appearance.issues.map(issue=><p role="status" key={issue}>{issue}</p>)}
      {appearance.error&&<p role="alert">{appearance.error}</p>}{progress.error&&<p role="alert">{progress.error}</p>}</>}
    </dialog></>;
}
