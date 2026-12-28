import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../js/admin.js',import.meta.url),'utf8');
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
test('admin splits enquiry and order queues, confirms directly into Orders, and opens the next actions',async()=>{
 const customer={name:'Test',phone:'9876543210',address:'Test address',city:'Manjeri',state:'Kerala',pin:'676121'};
 const base={createdAt:'2026-12-28T00:00:00Z',customer,total:600,lines:[{name:'Test item',qty:2,price:300,subtotal:600}]};
 const pending={...base,id:'pending-id',reference:'GP-PENDING',status:'pending',orderSection:'enquiries',nextStatuses:['confirmed','cancelled'],canDelete:true,canTrack:false};
 const shipped={...base,id:'shipped-id',reference:'GP-SHIPPED',status:'shipped',orderSection:'orders',nextStatuses:['delivered','returned','cancelled'],canDelete:false,canTrack:true};
 let records=[pending,shipped],calls=[],activeDialog=null;
 const els=new Map(),$=id=>{if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',value:'',hidden:false});return els.get(id)};
 const location={href:'https://gpstore.test/admin.html',search:''};
 const ctx={$,esc,money:n=>'₹'+n,URL,URLSearchParams,Date,location,history:{replaceState(a,b,url){location.href=url;location.search=new URL(url).search}},GPLabels:{recipient:o=>o.customer,slipAmount:o=>o.slipAmount??o.total},confirm:()=>true,setTimeout:()=>0,clearTimeout(){},document:{querySelectorAll:()=>[],body:{append(d){activeDialog=d}},createElement:()=>{
  const options={checked:true};let close;
  return {returnValue:'',setAttribute(){},querySelector:()=>options,addEventListener:(name,f)=>{close=f},remove(){activeDialog=null},showModal(){},apply(value){this.returnValue=value;close()}};
 }},api:async(path,method='GET',body)=>{
  calls.push([path,method,body]);if(path==='/api/me')throw Error('signed out for test');
  if(path==='/api/admin/data')return {orders:records,user:{name:'Admin',role:'admin'}};
  if(method==='PATCH'){const id=path.split('/').pop();records=records.map(o=>o.id!==id?o:{...o,status:body.status,orderSection:'orders',nextStatuses:body.status==='confirmed'?['packed','cancelled']:body.status==='packed'?['shipped','cancelled']:[],canDelete:body.status==='returned',canTrack:true});return {ok:true}}
  if(method==='DELETE'){records=records.filter(o=>o.id!==path.split('/').pop());return {ok:true}}
  throw Error('unexpected call');
 }};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 await vm.runInContext('refresh()',ctx);
 vm.runInContext("switchView('enquiries')",ctx);
 assert.match($('nav').innerHTML,/data-view="enquiries" class="active"/);
 assert.match($('orderRows').innerHTML,/GP-PENDING/);assert.doesNotMatch($('orderRows').innerHTML,/GP-SHIPPED/);
 assert.match($('orderRows').innerHTML,/Confirm order/);assert.doesNotMatch($('orderRows').innerHTML,/Tracking link/);
 const click=act=>$('view').onclick({target:{closest:()=>({dataset:{act},disabled:false})}});
 await click('order-status:pending-id:confirmed');
 assert.match($('nav').innerHTML,/data-view="orders" class="active"/);
 assert.match($('view').innerHTML,/GP-PENDING/);assert.match($('view').innerHTML,/Mark packed/);assert.match($('view').innerHTML,/Tracking link/);
 assert.equal(vm.runInContext('view',ctx),'orders');
 await click('order-status:pending-id:packed');assert.match($('view').innerHTML,/Mark shipped/);
 await click('back-order-list');assert.match($('orderRows').innerHTML,/GP-SHIPPED/);assert.match($('orderRows').innerHTML,/GP-PENDING/);
 vm.runInContext("switchView('enquiries')",ctx);assert.doesNotMatch($('orderRows').innerHTML,/GP-PENDING/);
 vm.runInContext("focusOrder('shipped-id')",ctx);assert.match($('nav').innerHTML,/data-view="orders" class="active"/);
 assert.match($('view').innerHTML,/Mark returned/);
 const returning=click('order-status:shipped-id:returned');assert.ok(activeDialog);assert.match(activeDialog.innerHTML,/Restore stock only/);
 activeDialog.apply('apply');await returning;
 assert.match($('view').innerHTML,/Returned/);assert.match($('view').innerHTML,/Delete order/);
 assert.ok(calls.some(([p,m,b])=>p.endsWith('/shipped-id')&&m==='PATCH'&&b.status==='returned'&&b.restock===true));
 await click('delete-order:shipped-id');assert.doesNotMatch($('orderRows').innerHTML,/GP-SHIPPED/);
 assert.ok(calls.some(([p,m])=>p.endsWith('/shipped-id')&&m==='DELETE'));
});
