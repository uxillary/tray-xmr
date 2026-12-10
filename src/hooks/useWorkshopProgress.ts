import { createContext, useEffect, useRef, useState } from 'react';
import type { MiningSessionStatus } from '../components/MiningSetup';
import { emptyProgress, observeProgress, progressCursor, progressStage, readProgress, saveProgress, type WorkshopProgress } from '../workshopProgress.mjs';

export type ProgressView={ledger:WorkshopProgress;stage:number;error:string|null;simulated:boolean};
export const WorkshopProgressContext=createContext<ProgressView>({ledger:emptyProgress(),stage:0,error:null,simulated:false});

/** App-owned; navigation, workshop hiding and Stop never reset earned progress. */
export function useWorkshopProgress(session:MiningSessionStatus|null,unavailable:boolean,simulated:boolean) {
  const [initial]=useState(()=>simulated?{ledger:emptyProgress(),blocked:false,error:null}:readProgress());
  const latest=useRef(initial.ledger),cursor=useRef(progressCursor(initial.ledger)),lastSaved=useRef(initial.ledger.checkpoint?.time??0);
  const [ledger,setLedger]=useState(initial.ledger),[error,setError]=useState(initial.error);
  const flush=()=>{
    if(simulated||initial.blocked)return;
    const saved=saveProgress(latest.current);
    setError(saved?null:'Workshop progress is available for this session but could not be saved.');
    if(saved)lastSaved.current=latest.current.checkpoint?.time??lastSaved.current;
  };
  useEffect(()=>{
    const next=observeProgress(latest.current,cursor.current,session,{unavailable});
    cursor.current=next.cursor;
    if(next.ledger!==latest.current){
      const earned=next.ledger.earned.length!==latest.current.earned.length;
      latest.current=next.ledger;setLedger(next.ledger);
      if(earned||(next.ledger.checkpoint?.time??0)-lastSaved.current>=15000)flush();
    }
    if(unavailable||session?.state!=='mining')flush();
  },[session,unavailable]);
  useEffect(()=>{
    const hide=()=>{if(document.hidden)flush();};
    window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hide);
    return()=>{window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hide);flush();};
  },[]);
  return {ledger,stage:progressStage(ledger),error,simulated};
}
