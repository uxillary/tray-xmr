import { useEffect, useState } from "react";
import type { Recipe, Box } from "./assetTypes";
import { numbers } from "./assetTypes";

function NumberList({ label, value, commit }: {label:string;value?:number[];commit:(v:number[])=>void}) {
  const serial=value?.join(",")??"",[text,setText]=useState(serial);
  useEffect(()=>setText(serial),[serial]);
  return <label>{label}<input value={text} onChange={e=>setText(e.target.value)} onBlur={()=>commit(numbers(text))}/></label>;
}

export default function AssetRecipeEditor({ recipe:r, update, presets }: { recipe:Recipe; update:(next:Recipe)=>void; presets:Record<string,Recipe> }) {
  const change=(next:Partial<Recipe>)=>update({...r,...next});
  const grid=r.grid ?? {counts:[1,1]};
  const gridChange=(next:Partial<NonNullable<Recipe["grid"]>>)=>{ const value={...r,grid:{...grid,...next}}; delete value.boxes; update(value); };
  const pair=(label:string,value:number[],set:(v:number[])=>void)=><label>{label}<span className="asset-pair">{value.map((n,i)=><input key={i} type="number" aria-label={`${label} ${i}`} value={n} onChange={e=>set(value.map((v,j)=>j===i?Number(e.target.value):v))}/>)}</span></label>;
  return <>
    <div className="asset-controls"><label>Preset<select value="" onChange={e=>update({...r,...presets[e.target.value]})}><option value="">Choose preset</option>{Object.keys(presets).map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Layer<select value={r.layer ?? "character"} onChange={e=>change({layer:e.target.value,usage:"runtime"})}>{["character","machinery","background","foreground","illumination","atmosphere","prop","icon"].map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Animation name<input value={r.name ?? ""} onChange={e=>change({name:e.target.value})} placeholder="squish-walk"/></label>
      <label>Pack<input value={r.pack ?? ""} onChange={e=>change({pack:e.target.value})}/></label>
      {pair("Columns / rows",grid.counts,v=>gridChange({counts:v}))}
      {pair("Source frame dimensions",grid.cell ?? [0,0],v=>gridChange({cell:v}))}
      <button onClick={()=>gridChange({cell:undefined})}>Auto frame dimensions</button>
      {pair("Source offset",grid.offset ?? [0,0],v=>gridChange({offset:v}))}
      {pair("Spacing",grid.spacing ?? [0,0],v=>gridChange({spacing:v}))}
      {pair("Margins",grid.margin ?? [0,0],v=>gridChange({margin:v}))}
      {pair("Logical frame",r.cell ?? [32,32],v=>change({cell:v}))}
      {pair("Pivot",r.pivot ?? [16,32],v=>change({pivot:v}))}
      <label>Common scale<input type="number" step="0.01" value={r.scale ?? 1} onChange={e=>change({scale:Number(e.target.value)})}/></label>
      <label>Frame ms<input type="number" value={r.frameMs ?? 250} onChange={e=>change({frameMs:Number(e.target.value)})}/></label>
    </div>
    <details><summary>Advanced extraction and background settings</summary><div className="asset-controls">
      <NumberList label="Frames per row" value={grid.rowCounts} commit={v=>gridChange({rowCounts:v.length?v:undefined})}/>
      <NumberList label="Excluded cell indices" value={grid.exclude} commit={v=>gridChange({exclude:v})}/>
      <label>Fit<select value={r.fit ?? "normalise"} onChange={e=>change({fit:e.target.value})}><option value="normalise">Normalise at common scale</option><option value="preserve">Preserve authored offsets</option><option value="stretch">Whole background only</option></select></label>
      <NumberList label="Sequence" value={r.sequence} commit={v=>change({sequence:v.length?v:undefined})}/>
      <NumberList label="Contact frame indices" value={r.contactFrames} commit={v=>change({contactFrames:v})}/>
      <label>Animation mode<select value={r.mode??"cycle"} onChange={e=>change({mode:e.target.value})}><option value="cycle">Timed cycle</option><option value="pose">Legacy four-pose adapter</option></select></label>
      <label><input type="checkbox" checked={r.binaryAlpha ?? false} onChange={e=>change({binaryAlpha:e.target.checked})}/>Require binary alpha</label>
      <label><input type="checkbox" checked={r.allowEdgeContact ?? false} onChange={e=>change({allowEdgeContact:e.target.checked})}/>Intentional source-edge contact</label>
      <label><input type="checkbox" checked={r.validateGutters !== false} onChange={e=>change({validateGutters:e.target.checked})}/>Validate empty gutters</label>
      <label>Explicit alpha threshold (changes detail)<input type="number" value={r.alphaThreshold ?? ""} onChange={e=>change({alphaThreshold:e.target.value?Number(e.target.value):undefined})} placeholder="Preserve alpha"/></label>
      <label>Maximum foreground loss<input type="number" step="0.05" value={r.maxAlphaLoss ?? .5} onChange={e=>change({maxAlphaLoss:Number(e.target.value)})}/></label>
      <label>Background removal<select value={r.backgroundRemoval?.mode ?? "none"} onChange={e=>change({backgroundRemoval:e.target.value==="none"?undefined:{mode:e.target.value,colors:e.target.value==="solid"?[[255,255,255]]:[[221,221,221],[153,153,153]],tile:8,maxRemovedFraction:.8}})}><option value="none">Preserve original</option><option value="solid">Exact solid border</option><option value="checker">Exact checker border</option></select></label>
      {r.backgroundRemoval && <>{r.backgroundRemoval.colors.map((color,i)=><label key={i}>Background color {i+1}<input type="color" value={"#"+color.map(n=>n.toString(16).padStart(2,"0")).join("")} onChange={e=>change({backgroundRemoval:{...r.backgroundRemoval!,colors:r.backgroundRemoval!.colors.map((c,j)=>j===i?[1,3,5].map(k=>parseInt(e.target.value.slice(k,k+2),16)):c)}})}/></label>)}
        <label>Checker tile<input type="number" value={r.backgroundRemoval.tile ?? 8} onChange={e=>change({backgroundRemoval:{...r.backgroundRemoval!,tile:Number(e.target.value)}})}/></label>
        {pair("Checker origin",r.backgroundRemoval.origin ?? [0,0],v=>change({backgroundRemoval:{...r.backgroundRemoval!,origin:v}}))}
        <label>Maximum background loss<input type="number" step="0.05" value={r.backgroundRemoval.maxRemovedFraction ?? .8} onChange={e=>change({backgroundRemoval:{...r.backgroundRemoval!,maxRemovedFraction:Number(e.target.value)}})}/></label></>}
    </div><div className="asset-boxes"><strong>Custom rectangles (left, top, right, bottom)</strong><button onClick={()=>{const value={...r,boxes:[...(r.boxes ?? []),[0,0,32,32] as Box]};delete value.grid;update(value);}}>Add rectangle</button>
      {r.boxes?.map((box,i)=><div key={i}>{box.map((n,j)=><input key={j} type="number" aria-label={`Rectangle ${i} coordinate ${j}`} value={n} onChange={e=>change({boxes:r.boxes!.map((b,k)=>k===i?b.map((v,l)=>l===j?Number(e.target.value):v) as Box:b)})}/>)}<button onClick={()=>change({boxes:r.boxes!.filter((_,k)=>k!==i)})}>Remove {i}</button></div>)}
    </div></details>
  </>;
}
