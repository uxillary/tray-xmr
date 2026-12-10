import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer as httpServer} from 'node:http';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {JSDOM} from 'jsdom';
import {createElement,act} from 'react';
import {createRoot} from 'react-dom/client';
import {fileURLToPath} from 'node:url';
import {emptyProgress,PROGRESS_KEY} from './workshopProgress.mjs';

test('progress persists through Stop/remount, previews are isolated, and collection never makes Stop inert',async()=>{
  const dom=new JSDOM('<div id="host"></div>',{url:'http://localhost:1420',pretendToBeVisual:true});
  const saved=new Map();
  for(const name of ['window','document','navigator','HTMLElement','localStorage','IS_REACT_ACT_ENVIRONMENT'])saved.set(name,Object.getOwnPropertyDescriptor(globalThis,name));
  for(const name of ['window','document','navigator','HTMLElement','localStorage'])Object.defineProperty(globalThis,name,{value:dom.window[name],configurable:true});
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
  dom.window.HTMLDialogElement.prototype.show=function(){this.setAttribute('open','');};
  dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
  const vite=await createServer({configFile:false,root:fileURLToPath(new URL('../',import.meta.url)),plugins:[react(),{name:'progress-css',enforce:'pre',resolveId(id){if(id.endsWith('.css'))return '\0progress-css:'+id;},load(id){if(id.startsWith('\0progress-css:'))return 'export default {}';}}],server:{middlewareMode:true,hmr:{server:httpServer()},watch:null},optimizeDeps:{noDiscovery:true},appType:'custom'});
  let root;let stops=0;
  try{
    const {useWorkshopProgress,WorkshopProgressContext}=await vite.ssrLoadModule('/src/hooks/useWorkshopProgress.ts');
    const {WorkshopProgressButton}=await vite.ssrLoadModule('/src/components/WorkshopProgress.tsx');
    function Host({session,simulated=false}){const state=useWorkshopProgress(session,false,simulated);return createElement(WorkshopProgressContext.Provider,{value:state},createElement('output',{'data-time':state.ledger.observedMs}),createElement(WorkshopProgressButton),createElement('button',{onClick(){stops++;}},'Stop mining'));}
    const now=Date.now();
    const sample=(delta,state='mining')=>({state,startupStage:null,processId:42,telemetryFreshness:'fresh',telemetry:{sampleTimeUnixMs:now-4000+delta,uptimeSeconds:10+delta/1000,shortHashrate:128,paused:false},telemetryScope:{processRunId:'run',miningSessionId:'session',destination:'userWallet',resultCountersReliable:true}});
    const render=async props=>act(async()=>root.render(createElement(Host,props)));
    root=createRoot(document.getElementById('host'));
    await render({session:sample(0)});await render({session:sample(2000)});
    assert.equal(document.querySelector('output').dataset.time,'2000');
    const button=()=>document.querySelector('.workshop-progress-button');
    await act(async()=>button().click());
    assert.ok(document.querySelector('dialog').open);assert.equal(document.querySelector('dialog').getAttribute('aria-modal'),null);
    assert.ok(document.body.textContent.includes('Collected'));
    await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Stop mining').click());assert.equal(stops,1);
    await render({session:sample(2000,'stopped')});assert.equal(JSON.parse(localStorage.getItem(PROGRESS_KEY)).observedMs,2000);
    await act(async()=>root.unmount());root=createRoot(document.getElementById('host'));
    await render({session:sample(4000)});assert.equal(document.querySelector('output').dataset.time,'2000','remount grants no offline interval');
    await act(async()=>root.unmount());root=createRoot(document.getElementById('host'));
    const real=localStorage.getItem(PROGRESS_KEY);
    await render({session:sample(0),simulated:true});await render({session:sample(2000),simulated:true});
    assert.equal(localStorage.getItem(PROGRESS_KEY),real,'simulated readings never write real progress');
    await act(async()=>root.unmount());root=createRoot(document.getElementById('host'));
    localStorage.setItem(PROGRESS_KEY,'damaged');await render({session:sample(0)});await render({session:sample(2000)});
    assert.equal(localStorage.getItem(PROGRESS_KEY),'damaged');assert.ok(button().textContent.includes('not saved'));
  }finally{
    if(root)await act(async()=>root.unmount());await vite.close();dom.window.close();
    for(const[name,value]of saved){if(value)Object.defineProperty(globalThis,name,value);else delete globalThis[name];}
  }
});
