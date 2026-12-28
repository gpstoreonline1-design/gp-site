import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const money=n=>'₹'+Number(n);
const element=()=>({hidden:false,disabled:false,innerHTML:'',textContent:'',focus(){},addEventListener(name,fn){this[name]=fn}});
test('checkout acknowledgement uses saved reference, waits for animation and preserves WhatsApp handoff',()=>{
 const code=source('js/store.js'),fn=code.slice(code.indexOf('function showOrderConfirmation('),code.indexOf('async function main(){'));
 for(const reduced of [false,true]){
  const els=Object.fromEntries(['orderSuccessTitle','orderWhatsApp','orderContinueShopping'].map(x=>[x,element()]));
  const note=element(),root={innerHTML:'',querySelector:()=>note};let callback,delay,assigned,cleared=false;
  const ctx={root,r:{reference:'GP-123',total:250,whatsappUrl:'https://wa.me/919400649499'},esc,money,svg:()=>'<svg/>',$:id=>els[id],window:{matchMedia:()=>({matches:reduced}),scrollTo(){},addEventListener(){}},location:{assign:value=>assigned=value},setTimeout:(fn,ms)=>(callback=fn,delay=ms,1),clearTimeout:()=>cleared=true};
  vm.runInNewContext(fn+'\nshowOrderConfirmation(root,r)',ctx);
  assert.match(root.innerHTML,/Order request placed!/);assert.match(root.innerHTML,/GP-123/);assert.match(root.innerHTML,/success-check/);assert.equal(assigned,undefined);
  assert.equal(delay,reduced?700:2200);callback();assert.equal(assigned,ctx.r.whatsappUrl);
  els.orderWhatsApp.click();assert.equal(cleared,true);
 }
});
test('tracking page loads only credentials in hash, displays current status, refreshes and removes invalid order data',async()=>{
 const els=Object.fromEntries(['trackingReference','trackingRefresh','trackingMessage','trackingContent'].map(x=>[x,element()]));
 let o={reference:'GP-123',status:'confirmed',createdAt:'2026-12-22T00:00:00Z',updatedAt:'2026-12-22T00:00:00Z',total:998,finalAmount:null,lines:[{name:'<Product>',option:'Red',qty:2,price:499,subtotal:998}]},calls=[],status=200,interval;
 const ctx={URLSearchParams,Intl,Date,JSON,esc,money,svg:()=>'<svg/>',$:id=>els[id],location:{hash:'#id=order-123&token='+'a'.repeat(64)},document:{hidden:false,addEventListener(){}},window:{addEventListener(){}},setInterval:(fn,ms)=>(interval=ms,1),fetch:async(path,opts)=>{calls.push([path,opts]);return {ok:status===200,status,json:async()=>o}}};
 vm.runInNewContext(source('js/tracking.js'),ctx);await new Promise(r=>setImmediate(r));
 assert.equal(interval,30000);assert.equal(calls[0][0],'/api/tracking/open');assert.equal(calls[0][1].cache,'no-store');
 assert.equal(els.trackingContent.hidden,false);assert.match(els.trackingContent.innerHTML,/Order confirmed/);assert.match(els.trackingContent.innerHTML,/\&lt;Product\&gt;/);assert.match(els.trackingContent.innerHTML,/Qty 2/);
 o={...o,status:'packed'};await els.trackingRefresh.onclick();
 assert.match(els.trackingContent.innerHTML,/Order packed/);assert.match(els.trackingContent.innerHTML,/awaiting shipment/);
 o={...o,status:'shipped',finalAmount:1050};await els.trackingRefresh.onclick();
 assert.match(els.trackingContent.innerHTML,/Order shipped/);assert.match(els.trackingContent.innerHTML,/Final amount/);
 o={...o,status:'returned'};await els.trackingRefresh.onclick();
 assert.match(els.trackingContent.innerHTML,/Order returned/);assert.doesNotMatch(els.trackingContent.innerHTML,/aria-current="step"/);
 status=404;o={error:'Tracking link is invalid or no longer available.'};await els.trackingRefresh.onclick();
 assert.equal(els.trackingContent.hidden,true);assert.equal(els.trackingContent.innerHTML,'');assert.match(els.trackingMessage.textContent,/invalid/);
});
test('tracking page is configured for fingerprinted deployment and non-indexed/no-cache access',()=>{
 assert.match(source('tracking.html'),/name="robots" content="noindex, nofollow"/);
 assert.match(source('tracking.html'),/name="referrer" content="no-referrer"/);
 assert.match(source('scripts/build.mjs'),/'tracking'/);
 assert.match(source('config/_headers'),/\/tracking\.html[\s\S]*Cache-Control: no-store/);
});
