import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../js/launch.js',import.meta.url),'utf8');
function simulate(storage=new Map(),reduced=false){
 let now=0,id=0,appended=0,removed=0,drawn=0,frames=new Map(),timers=new Map();
 const element=()=>{const classes=new Set();return{style:{},hidden:false,textContent:'3',classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},setAttribute(){},addEventListener(n,f){this[n]=f},showModal(){this.open=true},close(){this.open=false},remove(){removed++}}};
 const count=element(),dial=element(),digit=element(),reveal=element(),button=element(),image=element(),canvas={getContext:()=>({setTransform(){},clearRect(){},save(){},translate(){},rotate(){},fillRect(){drawn++},restore(){}})};
 const children={'.gp-launch-count':count,'.gp-launch-dial':dial,'.gp-launch-number':digit,'.gp-launch-reveal':reveal,canvas,button,img:image};
 const dialog=element();dialog.querySelector=s=>children[s];const store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const ctx={window:{localStorage:store,sessionStorage:store},document:{body:{style:{overflow:''},append(){appended++}},createElement:()=>dialog},location:{hash:''},HTMLDialogElement:function(){},assetUrl:s=>s,matchMedia:()=>({matches:reduced}),innerWidth:1200,innerHeight:800,devicePixelRatio:1,performance:{now:()=>now},requestAnimationFrame:f=>(frames.set(++id,f),id),cancelAnimationFrame:i=>frames.delete(i),setTimeout:(f,delay)=>(timers.set(++id,{at:now+delay,f}),id),clearTimeout:i=>timers.delete(i)};
 vm.runInNewContext(code,ctx);
 function step(t){now=t;const f=[...frames.values()];frames.clear();for(const fn of f)fn(t);for(const [k,v] of [...timers])if(v.at<=t){timers.delete(k);v.f()}}
 return {step,dialog,digit,reveal,count,button,get appended(){return appended},get removed(){return removed},get drawn(){return drawn}};
}
test('first visit counts down, draws confetti, then uncovers store; next visit does not show again',()=>{
 const storage=new Map(),s=simulate(storage);assert.equal(s.appended,1);
 s.step(0);assert.equal(s.digit.textContent,'3');s.step(1000);assert.equal(s.digit.textContent,'2');s.step(2000);assert.equal(s.digit.textContent,'1');
 s.step(3000);assert.equal(s.count.hidden,true);assert.equal(s.reveal.hidden,false);assert.ok(s.dialog.classList.contains('gp-launch-celebrate'));
 s.step(3016);assert.ok(s.drawn>0);s.step(3560);assert.ok(s.dialog.classList.contains('gp-launch-second'));s.step(6500);assert.equal(s.removed,1);
 assert.equal(simulate(storage).appended,0);
});
test('skip and reduced-motion mode close the dialog safely without repeat',()=>{
 const s=simulate();s.button.click();assert.equal(s.removed,1);s.step(7000);assert.equal(s.removed,1);
 const reduced=simulate(new Map(),true);assert.equal(reduced.count.hidden,true);reduced.step(1000);assert.equal(reduced.removed,1);assert.equal(reduced.drawn,0);
});
