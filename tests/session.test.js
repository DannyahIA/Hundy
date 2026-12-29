const assert=require('assert'),vm=require('vm');let store={},calls=0,onFetch=()=>{};
const tok=exp=>'x.'+Buffer.from(JSON.stringify({sub:'u1',exp})).toString('base64')+'.y';
const window={SUPABASE:{url:'https://s',key:'k'}};
vm.runInNewContext(require('fs').readFileSync(require('path').join(__dirname,'../src/session.js'),'utf8'),{window,atob,AbortSignal,localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},
 fetch:async()=>{calls++;onFetch();return{ok:true,json:async()=>({access_token:tok(9e9),refresh_token:'r2'})}}});
const S=window.HundySession,set=()=>store['hundy.session']=JSON.stringify({access:tok(1),refresh:'r1'});
(async()=>{await assert.rejects(S.fresh(),{reason:'signed-out'});set();const [a,b]=await Promise.all([S.fresh(),S.fresh()]);assert.equal(calls,1);assert.equal(a.refresh,'r2');assert.equal(b.id,'u1');
set();onFetch=()=>delete store['hundy.session'];await assert.rejects(S.fresh(),{reason:'signed-out'});assert.equal(store['hundy.session'],undefined);console.log('session ok')})();
