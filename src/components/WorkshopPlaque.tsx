/** Shared VA05 vector art; no new image fetch, animation or generated asset. */
export function WorkshopPlaque({marks,className,style,stage}:{marks:number;className?:string;style?:React.CSSProperties;stage?:number}) {
  return <svg className={className} style={style} data-cosmetic-stage={stage} aria-hidden="true" width="30" height="9" viewBox="0 0 30 9"><rect x="0" y="0" width="30" height="9" fill="#30251b"/><path d="M0 0H30V9H0Z" fill="none" stroke="#765b3b"/>{Array.from({length:Math.max(0,Math.min(4,marks))},(_,i)=><path key={i} d={`M${5+i*6} 2l2 2-2 2-2-2z`} fill="#b18a50"/>)}</svg>;
}
