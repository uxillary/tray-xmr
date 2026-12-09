import { useEffect, useRef, useState } from "react";
import type { Manifest, SceneContext } from "./assetTypes";

export default function AssetPlayback({ manifest:m, base, enabled, scene }:{manifest:Manifest;base:string;enabled:boolean;scene?:SceneContext}) {
  const [frame,setFrame]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[loop,setLoop]=useState(true);
  const [zoom,setZoom]=useState(4),[guides,setGuides]=useState(true),[context,setContext]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null), image=useRef<HTMLImageElement | null>(null);
  const room=useRef<HTMLImageElement|null>(null),[roomLoaded,setRoomLoaded]=useState(false),[anchor,setAnchor]=useState("cradle");
  const [loaded,setLoaded]=useState(false);
  useEffect(()=>{let active=true;setFrame(0);setPlaying(false);setLoaded(false);const sprite=new Image();sprite.onload=()=>{if(active){image.current=sprite;setLoaded(true);}};sprite.src=base+"atlas.png";return()=>{active=false;image.current=null;};},[base]);
  useEffect(()=>{let active=true;setRoomLoaded(false);if(!scene?.workshopImage)return;const background=new Image();background.onload=()=>{if(active){room.current=background;setRoomLoaded(true);}};background.src=scene.workshopImage;return()=>{active=false;room.current=null;};},[scene?.workshopImage]);
  useEffect(()=>{
    if(!enabled){setPlaying(false);return;}
    if(!playing)return;
    const stop=()=>setPlaying(false);document.addEventListener("visibilitychange",stop);window.addEventListener("blur",stop);
    const timer=window.setTimeout(()=>setFrame(f=>{if(!loop&&f>=m.sequence.length-1){setPlaying(false);return f;}return(f+1)%m.sequence.length;}),m.frameMs/speed);
    return()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",stop);window.removeEventListener("blur",stop);};
  },[enabled,playing,frame,speed,loop,m]);
  useEffect(()=>{
    if(!loaded||!canvas.current||!image.current)return;
    const target=canvas.current,c=target.getContext("2d");if(!c)return;
    const[w,h]=m.cell,inRoom=context&&roomLoaded&&room.current&&scene;
    target.width=(inRoom?scene.canvas[0]:w)*zoom;target.height=(inRoom?scene.canvas[1]:h)*zoom;c.imageSmoothingEnabled=false;c.clearRect(0,0,target.width,target.height);
    let x=0,y=0;
    if(inRoom){c.drawImage(room.current!,0,0,target.width,target.height);x=(scene.anchors[anchor]??Object.values(scene.anchors)[0])-m.pivot[0];y=scene.ground[1]-m.pivot[1];}
    c.drawImage(image.current,m.sequence[frame%m.sequence.length]*w,0,w,h,x*zoom,y*zoom,w*zoom,h*zoom);
    if(guides){c.strokeStyle="#e86cff";const px=(x+m.pivot[0])*zoom,py=Math.min(target.height-1,(y+m.pivot[1])*zoom);c.beginPath();c.moveTo(px,0);c.lineTo(px,target.height);c.moveTo(0,py);c.lineTo(target.width,py);c.stroke();}
  },[loaded,m,frame,zoom,guides,context,roomLoaded,anchor,scene]);
  return <section><h3>Processed animation {!enabled&&"· saved version"}</h3><div className="asset-playback"><canvas ref={canvas} aria-label="Processed frame with transparency and pivot guides"/></div><div className="asset-bar">
    <button disabled={!enabled||!loaded} onClick={()=>setPlaying(p=>!p)}>{playing?"Pause":"Play"}</button><button onClick={()=>{setPlaying(false);setFrame(f=>(f+m.sequence.length-1)%m.sequence.length);}}>Previous</button><button onClick={()=>{setPlaying(false);setFrame(f=>(f+1)%m.sequence.length);}}>Next</button><span>Step {frame+1}/{m.sequence.length} · frame {m.sequence[frame%m.sequence.length]}</span>
    <label>Speed<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[.25,.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}</select></label><label>Scale<select value={zoom} onChange={e=>setZoom(Number(e.target.value))}>{[1,2,4,8].map(n=><option key={n}>{n}</option>)}</select></label><label><input type="checkbox" checked={loop} onChange={e=>setLoop(e.target.checked)}/>Loop</label><label><input type="checkbox" checked={guides} onChange={e=>setGuides(e.target.checked)}/>Pivot / baseline</label>{m.layer==="character"&&scene?.workshopImage&&<><label><input type="checkbox" checked={context} onChange={e=>{setContext(e.target.checked);setZoom(e.target.checked?2:4);}}/>Workshop composition</label>{context&&<label>Interaction anchor<select value={anchor} onChange={e=>setAnchor(e.target.value)}>{Object.keys(scene.anchors).map(name=><option key={name}>{name}</option>)}</select></label>}</>}<a href={base+"contact.png"} target="_blank" rel="noreferrer">Contact sheet</a><a href={base+"manifest.json"} target="_blank" rel="noreferrer">Manifest</a>
  </div></section>;
}
