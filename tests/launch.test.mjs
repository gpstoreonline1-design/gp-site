import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../js/launch.js',import.meta.url),'utf8');
function simulate(storage=new Map(),reduced=false){
 let now=0,id=0,appended=0,removed=0,drawn=0,frames=new Map(),timers=new Map();
 const element=()=>{const classes=new Set();return{style:{},hidden:false,textContent:'3',classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},setAttribute(){},addEventListener(n,f){this[n]=f},showModal(){this.open=true},close(){this.open=false},remove(){removed++}}};
 const intro=element(),count=element(),dial=element(),digit=element(),reveal=element(),button=element(),image=element(),canvas={getContext:()=>({setTransform(){},clearRect(){},save(){},translate(){},rotate(){},fillRect(){drawn++},restore(){}})};
 count.hidden=true;reveal.hidden=true;
 const children={'.gp-launch-intro':intro,'.gp-launch-button':button,'.gp-launch-count':count,'.gp-launch-dial':dial,'.gp-launch-number':digit,'.gp-launch-reveal':reveal,canvas,button,img:image};
 const dialog=element();dialog.querySelector=s=>children[s];const store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const ctx={window:{localStorage:store,sessionStorage:store},document:{body:{style:{overflow:''},append(){appended++}},createElement:()=>dialog},location:{hash:''},HTMLDialogElement:function(){},assetUrl:s=>s,matchMedia:()=>({matches:reduced}),innerWidth:1200,innerHeight:800,devicePixelRatio:1,performance:{now:()=>now},requestAnimationFrame:f=>(frames.set(++id,f),id),cancelAnimationFrame:i=>frames.delete(i),setTimeout:(f,delay)=>(timers.set(++id,{at:now+delay,f}),id),clearTimeout:i=>timers.delete(i)};
 vm.runInNewContext(code,ctx);
 function step(t){now=t;const f=[...frames.values()];frames.clear();for(const fn of f)fn(t);for(const [k,v] of [...timers])if(v.at<=t){timers.delete(k);v.f()}}
 return {step,dialog,digit,reveal,count,intro,button,get appended(){return appended},get removed(){return removed},get drawn(){return drawn}};
}
test('waits for button, then counts down, blasts confetti and automatically uncovers the store on every homepage load',()=>{
 const storage=new Map([['gpstore-launch-v1','1']]),s=simulate(storage);
 assert.equal(s.appended,1);assert.equal(s.count.hidden,true);assert.equal(s.intro.hidden,false);
 s.step(15000);assert.equal(s.removed,0);assert.equal(s.count.hidden,true);
 s.button.click();assert.equal(s.intro.hidden,true);assert.equal(s.count.hidden,false);assert.equal(s.button.disabled,true);
 s.step(15000);assert.equal(s.digit.textContent,'3');
 s.step(16000);assert.equal(s.digit.textContent,'2');s.button.click();
 s.step(17000);assert.equal(s.digit.textContent,'1');
 s.step(18000);assert.equal(s.count.hidden,true);assert.equal(s.reveal.hidden,false);assert.ok(s.dialog.classList.contains('gp-launch-celebrate'));
 s.step(18016);assert.ok(s.drawn>0);s.step(18560);assert.ok(s.dialog.classList.contains('gp-launch-second'));s.step(21500);assert.equal(s.removed,1);
 assert.equal(simulate(storage).appended,1);
 assert.equal(storage.get('gpstore-launch-v1'),'1');
});
test('Escape does not skip and reduced-motion mode still requires the button and countdown',()=>{
 const s=simulate();let prevented=false;s.dialog.cancel({preventDefault(){prevented=true}});assert.ok(prevented);assert.equal(s.removed,0);
 const reduced=simulate(new Map(),true);reduced.step(1000);assert.equal(reduced.count.hidden,true);assert.equal(reduced.removed,0);
 reduced.button.click();reduced.step(1000);assert.equal(reduced.digit.textContent,'3');reduced.step(2000);assert.equal(reduced.digit.textContent,'2');reduced.step(3000);assert.equal(reduced.digit.textContent,'1');reduced.step(4000);assert.equal(reduced.reveal.hidden,false);reduced.step(5000);assert.equal(reduced.removed,1);assert.equal(reduced.drawn,0);
});
test('launch screen assets are loaded only by the homepage',()=>{
 for(const file of ['index','catalog','category','product','cart','offers','order','admin','review']){
  const html=readFileSync(new URL('../'+file+'.html',import.meta.url),'utf8');
  assert.equal(html.includes('js/launch.js'),file==='index');assert.equal(html.includes('css/launch.css'),file==='index');
 }
});
