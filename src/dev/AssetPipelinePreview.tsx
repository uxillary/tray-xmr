import { useEffect, useState } from "react";
import { boxesFor, type Asset, type Catalog, type Recipe } from "./assetTypes";
import AssetRecipeEditor from "./AssetRecipeEditor";
import AssetPlayback from "./AssetPlayback";
import "./AssetPipelinePreview.css";

export default function AssetPipelinePreview() {
  const [open,setOpen]=useState(false),[data,setData]=useState<Catalog|null>(null),[token,setToken]=useState("");
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[selected,setSelected]=useState<string[]>([]);
  const [current,setCurrent]=useState(""),[filter,setFilter]=useState("all"),[pack,setPack]=useState("all");
  const [recipe,setRecipe]=useState<Recipe>({}),[dirty,setDirty]=useState(false),[presetName,setPresetName]=useState(""),[pending,setPending]=useState("");
  const asset=data?.assets.find(a=>a.source===current);
  const choose=(a:Asset)=>{setCurrent(a.source);setRecipe(a.spec);setDirty(false);setPending("");};
  const update=(next:Recipe)=>{setRecipe(next);setDirty(true);};
  const ids=selected.length?selected:current?[current]:[];
  async function action(name:string,extra:Record<string,unknown>={},session=token){
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/__asset-api/action",{method:"POST",headers:{"Content-Type":"application/json","x-ember-asset-token":session},body:JSON.stringify({action:name,ids,...extra})});
      const result=await response.json();if(!response.ok||!result.ok)throw new Error(result.error??"Asset action failed");
      if(result.result.assets)setData(result.result);
      setMessage(result.summary||(name==="reference-check"?`${result.result.referenceReport.assets} accepted assets round-trip correctly.`:`${name} completed`));
      if(name==="save")setDirty(false);setPending("");return true;
    }catch(error){setMessage(String(error));return false;}finally{setBusy(false);}
  }
  useEffect(()=>{
    if(!open)return;let active=true;
    fetch("/__asset-api/session",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("Unavailable");return r.json();}).then(result=>{if(active){setToken(result.token);void action("describe",{},result.token);}}).catch(()=>{if(active)setMessage("Enable editing with npm run assets:dev. Static previews remain at /.asset-pipeline/index.html.");});
    return()=>{active=false;};
  },[open]);
  useEffect(()=>{if(data?.assets.length&&!data.assets.some(a=>a.source===current))choose(data.assets[0]);},[data]);
  const visible=data?.assets.filter(a=>(pack==="all"||a.pack===pack)&&(filter==="all"||(filter==="technically-valid"?a.status==="ready":a.state===filter)))??[];
  return <details className="asset-tools" onToggle={e=>setOpen(e.currentTarget.open)}><summary>VA02 · Artwork configuration and review</summary>{open&&<>
    <div className="asset-bar"><strong>{data?.profile??"Asset tools"}</strong><span>{data&&Object.entries(data.summary).map(([k,v])=>`${v} ${k}`).join(" · ")}</span><button disabled={busy||!token} onClick={()=>void action("describe")}>Refresh batch</button><button disabled={busy||!token} onClick={()=>void action("reference-check")}>Check accepted runtime dataset</button></div>
    <p role="status" className="asset-message">{busy?"Processing locally…":message||"Staging only. Promotion adds to an inactive library; the active workshop is preserved."}</p>
    {data&&<div className="asset-layout"><aside className="asset-list"><div className="asset-filters"><select aria-label="Filter category" value={pack} onChange={e=>setPack(e.target.value)}><option value="all">All categories</option>{[...new Set(data.assets.map(a=>a.pack))].map(p=><option key={p}>{p}</option>)}</select><select aria-label="Filter status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All states</option>{["unconfigured","needs-attention","reference","technically-valid","awaiting-approval","approved","promoted","rejected"].map(s=><option key={s}>{s}</option>)}</select></div>
      <button disabled={busy} onClick={()=>setSelected(visible.map(a=>a.source))}>Select filtered</button><button onClick={()=>setSelected([])}>Clear selection</button>{visible.map(a=><div key={a.source} className={`asset-row${current===a.source?" is-selected":""}`}><input aria-label={`Select ${a.source}`} type="checkbox" checked={selected.includes(a.source)} onChange={e=>setSelected(s=>e.target.checked?[...s,a.source]:s.filter(i=>i!==a.source))}/><button disabled={busy||dirty} onClick={()=>choose(a)}><span>{a.source.split("/").pop()}</span><small>{a.state} · {a.pack}</small></button></div>)}
    </aside><main className="asset-editor">{asset&&<>
      <h3>{asset.source.split("/").pop()}</h3><p>{asset.reason||`${asset.state} · ${asset.status==="ready"?"technical validation passed":"not a runtime candidate"}`}</p>
      <div className="asset-source"><img src={"/"+asset.source.split("/").map(encodeURIComponent).join("/")} alt="Original source artwork"/><svg viewBox={`0 0 ${asset.analysis?.size.join(" ")??"1 1"}`} aria-label="Live extraction grid">{asset.analysis&&boxesFor(recipe,asset.analysis.size).map((b,i)=><g key={i}><rect x={b[0]} y={b[1]} width={Math.max(0,b[2]-b[0])} height={Math.max(0,b[3]-b[1])}/><text x={b[0]+3} y={b[1]+14}>{i}</text></g>)}</svg></div>
      <p>Suggestion: <strong>{asset.suggestion.confidence}</strong> · {asset.suggestion.reason}</p><button disabled={busy||!asset.suggestion.boxes.length} onClick={()=>{const next={...recipe,boxes:asset.suggestion.boxes};delete next.grid;update(next);}}>Use suggested rectangles</button>{asset.suggestion.grid&&<button disabled={busy} onClick={()=>{const next={...recipe,grid:asset.suggestion.grid};delete next.boxes;update(next);}}>Use suggested grid</button>}
      <fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}><AssetRecipeEditor recipe={recipe} update={update} presets={data.presets}/></fieldset>
      <div className="asset-bar"><button disabled={busy} onClick={()=>void action("save",{ids:[current],spec:{...recipe,layer:recipe.layer??"character",cell:recipe.cell??[32,32],pivot:recipe.pivot??[16,32],pack:recipe.pack??asset.pack,usage:"runtime"}})}>Save configuration{dirty?" *":""}</button><button disabled={busy||selected.length<2} onClick={()=>void action("save",{ids:selected,spec:{...recipe,layer:recipe.layer??"character",cell:recipe.cell??[32,32],pivot:recipe.pivot??[16,32],pack:recipe.pack??asset.pack,usage:"runtime"}})}>Apply configuration to selected</button><button disabled={busy||dirty} onClick={()=>void action("process",{ids:[current]})}>Process source</button><button disabled={!dirty} onClick={()=>choose(asset)}>Discard edits</button><input aria-label="Preset name" placeholder="my-character-preset" value={presetName} onChange={e=>setPresetName(e.target.value)}/><button disabled={busy||!presetName} onClick={()=>void action("preset",{name:presetName,spec:recipe})}>Save reusable preset</button><a href={data.stage+"overrides.json"} download>Export configurations</a><a href={data.stage+"presets.json"} download>Export presets</a></div>
      {asset.manifestData&&asset.manifest&&<AssetPlayback key={asset.manifest} manifest={asset.manifestData} base={data.stage+asset.manifest.replace(/manifest.json$/,"")} enabled={!busy&&!dirty} scene={data.scene}/>}
    </>}</main><footer className="asset-batch"><span>{ids.length} selected</span>{["process","approve","promote","withdraw","reference","reject"].map(name=><button key={name} disabled={busy||dirty||!ids.length} onClick={()=>name==="process"?void action(name):setPending(name)}>{name}</button>)}{pending&&<span>Confirm {pending} for {ids.length} asset(s)? <button disabled={busy} onClick={()=>void action(pending)}>Confirm {pending}</button><button onClick={()=>setPending("")}>Cancel</button></span>}</footer></div>}
  </>}</details>;
}
