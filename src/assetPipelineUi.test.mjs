import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { JSDOM } from 'jsdom';
import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';
import { fileURLToPath } from 'node:url';

test('owner configures a source through the live grid, saves, processes and confirms batch review',async()=>{
  const dom=new JSDOM('<div id="host"></div>',{url:'http://localhost:1420',pretendToBeVisual:true});
  const saved=new Map();
  for(const name of ['window','document','navigator','HTMLElement','IS_REACT_ACT_ENVIRONMENT','fetch','Image'])saved.set(name,Object.getOwnPropertyDescriptor(globalThis,name));
  for(const name of ['window','document','navigator','HTMLElement'])Object.defineProperty(globalThis,name,{value:dom.window[name],configurable:true});
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  globalThis.Image=class{set src(_value){queueMicrotask(()=>this.onload?.());}};
  const draws=[],pending=new Map();let timerId=9000;
  dom.window.HTMLCanvasElement.prototype.getContext=()=>({clearRect(){},drawImage(...args){draws.push(args);},beginPath(){},moveTo(){},lineTo(){},stroke(){}});
  const schedule=window.setTimeout.bind(window),cancel=window.clearTimeout.bind(window);
  window.setTimeout=(fn,delay,...args)=>{if(delay===250){const id=++timerId;pending.set(id,fn);return id;}return schedule(fn,delay,...args);};
  window.clearTimeout=id=>{if(!pending.delete(id))cancel(id);};
  const requests=[];
  const asset={source:'art/clip.png',pack:'EA03',status:'flagged',state:'unconfigured',approved:false,analysis:{size:[16,10]},spec:{},suggestion:{confidence:'high',reason:'Two separated cells',boxes:[[0,0,8,10],[8,0,16,10]],grid:{counts:[2,1]}}};
  const catalog={profile:'Test workshop',summary:{discovered:1,ready:0,flagged:1},assets:[asset],presets:{small:{layer:'character',cell:[32,32],pivot:[16,32]}},stage:'/.asset-pipeline/',scene:{canvas:[320,144],ground:[70,118,212,118],anchors:{home:78,cradle:209},workshopImage:'/living-core/v3/lw02a-workshop.png'}};
  globalThis.fetch=async(url,options)=>{
    if(url.endsWith('/session'))return {ok:true,json:async()=>({token:'test-token'})};
    const payload=JSON.parse(options.body);requests.push(payload);
    if(payload.action==='save'){asset.spec=payload.spec;asset.state='needs-attention';}
    if(payload.action==='process'){asset.status='ready';asset.state='awaiting-approval';catalog.summary.ready=1;catalog.summary.flagged=0;asset.manifest='assets/test/manifest.json';asset.manifestData={layer:'character',cell:[32,32],pivot:[16,32],sequence:[0,1],frames:2,frameMs:250,artifacts:{}};}
    if(payload.action==='approve'){asset.approved=true;asset.state='approved';}
    return {ok:true,json:async()=>({ok:true,result:structuredClone(catalog)})};
  };
  const vite=await createServer({configFile:false,root:fileURLToPath(new URL('../',import.meta.url)),plugins:[react(),{name:'asset-css-test',enforce:'pre',resolveId(id){if(id.endsWith('.css'))return '\0asset-css:'+id;},load(id){if(id.startsWith('\0asset-css:'))return 'export default {}';}}],server:{middlewareMode:true,hmr:{server:createHttpServer()},watch:null},optimizeDeps:{noDiscovery:true},appType:'custom'});
  let root;
  try{
    const {default:Preview}=await vite.ssrLoadModule('/src/dev/AssetPipelinePreview.tsx');
    root=createRoot(document.getElementById('host'));
    await act(async()=>root.render(createElement(Preview)));
    const details=document.querySelector('details');
    await act(async()=>{details.open=true;details.dispatchEvent(new window.Event('toggle'));});
    const button=label=>[...document.querySelectorAll('button')].find(b=>b.textContent===label);
    assert.ok(document.body.textContent.includes('Test workshop'));
    await act(async()=>button('Use suggested grid').click());
    assert.equal(document.querySelectorAll('.asset-source rect').length,2);
    assert.ok(button('Process source').disabled,'unsaved configurations cannot process');
    await act(async()=>button('Save configuration *').click());
    assert.deepEqual(requests.find(r=>r.action==='save').spec.grid.counts,[2,1]);
    assert.equal(button('Process source').disabled,false);
    await act(async()=>button('Process source').click());
    assert.ok(document.body.textContent.includes('awaiting-approval'));
    await act(async()=>button('Next').click());
    assert.equal(draws.at(-1)[1],32,'stepping samples the next atlas cell');
    const composition=[...document.querySelectorAll('label')].find(l=>l.textContent==='Workshop composition').querySelector('input');
    await act(async()=>composition.click());
    assert.equal(document.querySelector('canvas').width,640);
    assert.deepEqual(draws.at(-1).slice(5),[386,172,64,64],'character pivot is mounted at cradle (209,118) at 2x');
    await act(async()=>button('Play').click());
    assert.equal(pending.size,1,'playback owns one low-rate timer');
    await act(async()=>window.dispatchEvent(new window.Event('blur')));
    assert.equal(pending.size,0,'blur stops preview playback');
    await act(async()=>button('approve').click());
    assert.equal(requests.some(r=>r.action==='approve'),false,'approval needs explicit confirmation');
    await act(async()=>button('Confirm approve').click());
    assert.equal(requests.filter(r=>r.action==='approve').length,1);
  }finally{
    if(root)await act(async()=>root.unmount());
    assert.equal(pending.size,0,'preview unmount leaves no timer');
    await vite.close();dom.window.close();
    for(const[name,descriptor]of saved){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}
  }
});
