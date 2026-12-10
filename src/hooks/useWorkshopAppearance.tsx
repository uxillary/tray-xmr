import {createContext,useContext,useState,type ReactNode} from 'react';
import {WorkshopProgressContext} from './useWorkshopProgress';
import {DEFAULT_COSMETICS,readCosmetics,resolveCosmetics,saveCosmetics,type CosmeticSelection} from '../workshopCosmetics.mjs';

type AppearanceView={selection:CosmeticSelection;error:string|null;issues:string[];apply:(next:CosmeticSelection)=>void};
export const WorkshopAppearanceContext=createContext<AppearanceView>({selection:{...DEFAULT_COSMETICS},error:null,issues:[],apply:()=>{}});

/** Installation-local appearance, independent of wallet/settings and progress.
 * Preview/test App instances never read or write real appearance storage. */
export function WorkshopAppearanceProvider({children}:{children:ReactNode}) {
  const progress=useContext(WorkshopProgressContext);
  const [initial]=useState(()=>progress.simulated?{selection:{...DEFAULT_COSMETICS},blocked:false,error:null}:readCosmetics());
  const [selection,setSelection]=useState(initial.selection),[error,setError]=useState(initial.error);
  const resolved=resolveCosmetics(selection,progress.ledger.earned.map(e=>e.id));
  const apply=(next:CosmeticSelection)=>{
    const valid=resolveCosmetics(next,progress.ledger.earned.map(e=>e.id)).selection;
    setSelection(valid);
    if(progress.simulated)return;
    if(initial.blocked){setError(initial.error);return;}
    setError(saveCosmetics(valid)?null:'Appearance is available for this session but could not be saved.');
  };
  return <WorkshopAppearanceContext.Provider value={{selection:resolved.selection,error,issues:resolved.issues,apply}}>{children}</WorkshopAppearanceContext.Provider>;
}
