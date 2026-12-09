import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { assetDevPlugin } from './asset-dev-plugin.mjs';

async function fixture(enabled=true) {
  let middleware,calls=0;
  const http=createServer((req,res)=>middleware ? middleware(req,res,()=>{res.writeHead(404);res.end();}) : (res.writeHead(404),res.end()));
  assetDevPlugin({enabled,runner:async payload=>{calls++;return {ok:true,result:payload};}}).configureServer({config:{root:process.cwd()},httpServer:http,middlewares:{use(fn){middleware=fn;}}});
  await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${http.address().port}`;
  return {base,http,get calls(){return calls;},close:()=>new Promise(resolve=>http.close(resolve))};
}
test('development API is disabled by default and refuses cross-origin and unauthorised mutation',async()=>{
  const disabled=await fixture(false);try{assert.equal((await fetch(disabled.base+'/__asset-api/session')).status,404);}finally{await disabled.close();}
  const f=await fixture();try{
    assert.equal((await fetch(f.base+'/__asset-api/session',{headers:{Origin:'https://outside.example'}})).status,403);
    assert.equal((await fetch(f.base+'/__asset-api/session',{headers:{Origin:'null'}})).status,403);
    const {token}=await(await fetch(f.base+'/__asset-api/session',{headers:{Origin:f.base}})).json();
    for(const value of ['', '0'.repeat(64)])assert.equal((await fetch(f.base+'/__asset-api/action',{method:'POST',headers:{Origin:f.base,'Content-Type':'application/json','x-ember-asset-token':value},body:'{"action":"describe"}'})).status,403);
    const post=payload=>fetch(f.base+'/__asset-api/action',{method:'POST',headers:{Origin:f.base,'Content-Type':'application/json','x-ember-asset-token':token},body:JSON.stringify(payload)});
    assert.equal((await post({action:'shell',command:'anything'})).status,400);
    assert.equal(f.calls,0);
    assert.equal((await post({action:'describe'})).status,200);assert.equal(f.calls,1);
    assert.equal((await post({action:'save',spec:{name:'x'.repeat(270000)}})).status,413);
  }finally{await f.close();}
});
