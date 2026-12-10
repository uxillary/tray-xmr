import { useEffect, useMemo, useState } from "react";
import { LivingCore } from "../components/LivingCore";
import current from "../workshopScene.json";
import previous from "../workshopScene.previous.json";
import type { LivingCoreView } from "../livingCoreState.mjs";
import { WORKSHOP, WORKSHOP_ANCHORS } from "../workshopBehaviour.mjs";
import type { WorkshopComposition } from "../workshopComposition";
import { WorkshopProgressContext } from '../hooks/useWorkshopProgress';
import { WorkshopAppearanceProvider } from '../hooks/useWorkshopAppearance';
import { WorkshopProgressButton } from '../components/WorkshopProgress';
import { MILESTONES, emptyProgress } from '../workshopProgress.mjs';
import "./WorkshopCompositionPreview.css";

type Candidate = {id:string;label:string;manifest:string};
type State = "ready"|"starting"|"mining"|"stale"|"stopping"|"stopped"|"error";

/** Both sides use the production renderer/player. All telemetry here is simulated. */
export default function WorkshopCompositionPreview({createView}:{createView:(state:State)=>LivingCoreView}) {
  const [open,setOpen]=useState(false),[candidates,setCandidates]=useState<Candidate[]>([]),[id,setId]=useState("");
  const [scene,setScene]=useState<WorkshopComposition|null>(null),[message,setMessage]=useState("");
  const [state,setState]=useState<State>("ready"),[animate,setAnimate]=useState(false),[zoom,setZoom]=useState(1);
  const [anchor,setAnchor]=useState("auto"),[phase,setPhase]=useState("walk"),[frame,setFrame]=useState(0);
  const [hidden,setHidden]=useState<string[]>([]),[guides,setGuides]=useState(true);
  const [cosmeticStage,setCosmeticStage]=useState(-1);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    fetch("/.asset-pipeline/scenes/catalog.json",{signal:controller.signal,cache:"no-store"})
      .then(r=>{if(!r.ok)throw new Error("Run npm run workshop:preview first");return r.json();})
      .then(data=>{setCandidates(data.compositions);setId(existing=>existing||data.compositions[0]?.id||"");})
      .catch(error=>{if(!controller.signal.aborted)setMessage(String(error));});
    return()=>controller.abort();
  },[open]);
  useEffect(()=>{
    const candidate=candidates.find(c=>c.id===id);if(!open||!candidate)return;
    const controller=new AbortController();setScene(null);setHidden([]);
    fetch(candidate.manifest,{signal:controller.signal,cache:"no-store"}).then(r=>r.json())
      .then(value=>{setScene(value);setMessage(value.approval?.ownerApproved ? "VA04 accepted. Review the corrected wheel and VA05 cosmetic stages; simulated cosmetics are never saved." : "Candidate artwork is unapproved. Active production composition is unchanged.");})
      .catch(error=>{if(!controller.signal.aborted)setMessage(String(error));});
    return()=>controller.abort();
  },[open,id,candidates]);
  const view=useMemo(()=>createView(state),[state,createView]);
  const definitions: {label:string;scene:WorkshopComposition}[]=[{label:"Previous workshop · reversible fallback",scene:previous},...(scene?[{label:candidates.find(c=>c.id===id)?.label??id,scene}]:[{label:"Approved active Amberlit Foundry",scene:current}])];
  const layerIds=scene?[...new Set([...scene.baseLayers,"crystal-dormant","crystal-lit",...scene.layers.map(l=>l.id),"character","shadow","contact"])]:[];
  const simulatedLedger={...emptyProgress(),observedMs:cosmeticStage<0?0:MILESTONES[cosmeticStage].requiredMs,earned:MILESTONES.filter(m=>cosmeticStage>=0&&m.stage<=cosmeticStage).map(m=>({id:m.id,at:0}))};
  return <details className="composition-preview" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Workshop review · VA06 personalisation</summary>{open&&<WorkshopProgressContext.Provider value={{ledger:simulatedLedger,stage:Math.max(0,cosmeticStage),error:null,simulated:true}}><WorkshopAppearanceProvider>
    <p>Isolated visual review · simulated states only · no native mining commands. {message}</p>
    <div className="composition-controls">
      <label>Candidate<select value={id} onChange={e=>setId(e.target.value)}>{candidates.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
      <label>State<select value={state} onChange={e=>setState(e.target.value as State)}>{["ready","starting","mining","stale","stopping","stopped","error"].map(s=><option key={s}>{s}</option>)}</select></label>
      <label><input type="checkbox" checked={animate} onChange={e=>setAnimate(e.target.checked)}/>Animate (respects OS reduced motion)</label>
      <label>Scale<select value={zoom} onChange={e=>setZoom(Number(e.target.value))}><option value="1">1× · native 320×144</option><option value="2">2× · nearest pixels</option><option value="3">3× · nearest pixels</option></select></label>
      <label>Alignment<select value={anchor} onChange={e=>{setAnchor(e.target.value);setAnimate(false);}}><option value="auto">State / natural movement</option>{["home","shelf","cabinet","cradle"].map(a=><option key={a}>{a}</option>)}</select></label>
      <label>Held clip<select disabled={animate||anchor==="auto"} value={phase} onChange={e=>{setPhase(e.target.value);setFrame(0);}}>{["idle","walk","inspect","tend","rest","stretch","turn","wake","withdraw","look","settle"].map(p=><option key={p}>{p}</option>)}</select></label>
      <label>Held frame<input disabled={animate||anchor==="auto"} type="range" min="0" max={Math.max(0,(current.character.clips[phase as keyof typeof current.character.clips]?.frames??1)-1)} value={frame} onChange={e=>setFrame(Number(e.target.value))}/>{frame}</label>
      <label><input type="checkbox" checked={guides} onChange={e=>setGuides(e.target.checked)}/>Floor / interaction guides</label>
      <label>Simulated cosmetics<select value={cosmeticStage} onChange={e=>setCosmeticStage(Number(e.target.value))}><option value="-1">No collected markers</option>{['The Spark','The Workshop','The Foundry','The Core'].map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label>
    </div>
    <div className="composition-pair">{definitions.map(({label,scene:definition})=>{
      const geometry=definition.geometry??WORKSHOP,anchors=geometry.anchors??WORKSHOP_ANCHORS;
      const held=!animate&&anchor!=="auto";
      return <figure key={definition.id??"current"}><figcaption>{label}</figcaption><div className="composition-stage" style={{width:320*zoom,height:144*zoom}}><div className="composition-logical" style={{transform:`scale(${zoom})`}}>
        <LivingCore view={view} composition={definition} reducedMotion={!animate} hiddenLayers={definition.id?hidden:[]} inspectFrame={held?frame:undefined} inspectPosition={held?anchors[anchor]:undefined} inspectPhase={held?phase:undefined}/>
        {guides&&<svg className="composition-guides" viewBox="0 0 320 144" aria-label="Floor, walk corridor and interaction anchors"><path d={`M${geometry.minX} ${geometry.groundY}H${geometry.maxX}`}/>{Object.entries(anchors).map(([name,x])=><g key={name}><path d={`M${x} ${geometry.groundY-3}v6`}/><text x={x} y={geometry.groundY+9}>{name}</text></g>)}<circle cx={(definition.contact??[220,103])[0]} cy={(definition.contact??[220,103])[1]} r="2"/></svg>}
      </div></div></figure>;
    })}</div>
    <WorkshopProgressButton/>
    <details><summary>Candidate layer visibility</summary><div className="composition-controls">{layerIds.map(layer=><label key={layer}><input type="checkbox" checked={!hidden.includes(layer)} onChange={e=>setHidden(v=>e.target.checked?v.filter(id=>id!==layer):[...v,layer])}/>{layer}</label>)}</div></details>
  </WorkshopAppearanceProvider></WorkshopProgressContext.Provider>}</details>;
}
