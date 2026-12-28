import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handle} from '../server/api.js';

// D1-compatible test adapter: actual SQLite and atomic batches.
export function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('../database/migrations/0001_initial.sql',import.meta.url),'utf8'));
 const insert=db.prepare('INSERT INTO records(section,id,data) VALUES(?,?,?)');
 const customer={name:'Test Customer',phone:'9876543210',address:'Test address',city:'Manjeri',state:'Kerala',pin:'676121'};
 for(const [id,status,amount,qty] of [['test-delivered','delivered',1299,3],['test-open','pending',500,1],['test-cancelled','cancelled',900,9]]) {
  const order={id,reference:'GP-'+id.toUpperCase(),status,createdAt:'2026-01-01T00:00:00Z',deliveredAt:'2026-01-31T19:00:00Z',customer,total:amount,lines:[{productId:'test',name:'Test item',qty,price:amount/qty,subtotal:amount}]};
  insert.run('orders',id,JSON.stringify(order));
 }
 const wrap=(q,args=[])=>({bind:(...values)=>wrap(q,values),all:async()=>({results:db.prepare(q).all(...args)}),first:async()=>db.prepare(q).get(...args),run:async()=>({meta:{changes:db.prepare(q).run(...args).changes}}),_q:q,_args:args});
 const D1={prepare:q=>wrap(q),batch:async steps=>{db.exec('BEGIN');try{const results=steps.map(s=>{const stmt=db.prepare(s._q);return stmt.columns().length?{results:stmt.all(...s._args)}:{meta:{changes:stmt.run(...s._args).changes}}});db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}};
 return {db,env:{DB:D1,ADMIN_PASSWORD:'test-password-12345'}};
}
test('authenticated endpoint, accurate totals, deletion archive and public isolation',async()=>{
 const {env,db}=fixture(),origin='https://gpstore.test';
 let cookie='';
 const request=(path,method='GET',body)=>handle(new Request(origin+path,{method,headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 assert.equal((await request('/api/admin/analytics')).status,401);
 const login=await request('/api/login','POST',{username:'admin',password:env.ADMIN_PASSWORD});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
 const first=await (await request('/api/admin/analytics')).json(),y=first.years.find(y=>y.year===2026);
 assert.equal(y.orders,1);assert.equal(y.units,3);assert.equal(y.revenuePaise,129900);assert.equal(y.months[1].orders,1);assert.equal(first.active.revenuePaise,50000);
 const del=await request('/api/admin/orders/test-delivered','DELETE');assert.equal(del.status,200);
 const second=await (await request('/api/admin/analytics')).json();assert.deepEqual(second,first);
 const archived=JSON.parse(db.prepare("SELECT data FROM records WHERE section='sales_history'").get().data);assert.equal(archived.amountPaise,129900);assert.equal(archived.customer,undefined);
 const admin=await (await request('/api/admin/data')).json();assert.ok(!admin.orders.some(o=>o.id==='test-delivered'));assert.equal(admin.sales_history,undefined);
 const pub=await (await request('/api/store')).json();assert.equal(pub.sales_history,undefined);assert.equal(pub.orders,undefined);
 db.close();
});

test('private tracking link follows confirmed orders and legacy orders without disclosing recipient details',async()=>{
 const {env,db}=fixture(),origin='https://gpstore.test';
 let cookie='';
 const request=(path,method='GET',body,auth=true)=>handle(new Request(origin+path,{method,headers:{Origin:origin,Cookie:auth?cookie:'','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const issue=(id,auth=true)=>request('/api/admin/orders/'+id+'/tracking-link','POST',{},auth);
 const track=(id,token)=>request('/api/tracking/open','POST',{id,token},false);
 // Simulate the real store: tracked product and pending enquiry with snapshots.
 const product={id:'tracking-test',name:'Test Gadget',category:'gadgets',availability:'in_stock',type:'simple',trackStock:true,stock:10,price:250,mrp:300,images:[],variants:[],policyIds:[]};
 db.prepare("INSERT INTO records(section,id,data) VALUES('products',?,?)").run(product.id,JSON.stringify(product));
 const checkout={requestId:'e74b2284-78b6-4df0-bd83-84a6c3d89890',name:'Private Name',phone:'9876543210',address:'Private building',city:'Manjeri',state:'Kerala',pin:'676121',note:'Private note',lines:[{productId:product.id,variantId:'',qty:2}],expectedTotal:500};
 const created=await request('/api/orders','POST',checkout,false);
 assert.equal(created.status,201);
 const saved=await created.json();
 assert.equal(saved.total,500);assert.match(saved.whatsappUrl,/^https:\/\/wa.me\//);
 const repeated=await request('/api/orders','POST',checkout,false);assert.equal(repeated.status,200);assert.equal((await repeated.json()).reference,saved.reference);
 assert.equal((await issue(checkout.requestId,false)).status,401);
 const login=await request('/api/login','POST',{username:'admin',password:env.ADMIN_PASSWORD});
 cookie=login.headers.get('set-cookie').split(';')[0];
 assert.equal((await issue(checkout.requestId)).status,409);
 assert.equal((await track(checkout.requestId,'a'.repeat(64))).status,404);
 assert.equal((await request('/api/admin/orders/'+checkout.requestId,'PATCH',{status:'confirmed'})).status,200);
 const createdLink=await (await issue(checkout.requestId)).json(),token=createdLink.token;
 assert.match(token,/^[a-f0-9]{64}$/);
 assert.equal((await (await issue(checkout.requestId)).json()).token,token);
 assert.equal((await track(checkout.requestId,'f'.repeat(64))).status,404);
 assert.equal((await track('test-delivered',token)).status,404);
 assert.equal((await track(checkout.requestId,'bad')).status,404);
 const response=await track(checkout.requestId,token);assert.equal(response.status,200);
 assert.equal(response.headers.get('cache-control'),'no-store');
 const confirmed=await response.json();
 assert.equal(confirmed.status,'confirmed');assert.equal(confirmed.reference,saved.reference);
 assert.deepEqual(confirmed.lines,[{name:'Test Gadget',option:'',qty:2,price:250,subtotal:500}]);
 assert.equal(confirmed.total,500);assert.equal(confirmed.finalAmount,null);
 for(const key of ['customer','shipping','fingerprint','trackingToken','id'])assert.equal(confirmed[key],undefined);
 assert.ok(!JSON.stringify(confirmed).includes('Private'));assert.ok(!JSON.stringify(confirmed).includes('9876543210'));
 const admin=await (await request('/api/admin/data')).json();
 const order=admin.orders.find(o=>o.id===checkout.requestId);assert.equal(order.hasTracking,true);assert.equal(order.trackingToken,undefined);
 assert.equal((await request('/api/admin/orders/'+checkout.requestId+'/slip','PATCH',{...checkout,slipAmount:550})).status,200);
 assert.equal((await (await track(checkout.requestId,token)).json()).finalAmount,550);
 assert.equal((await request('/api/admin/orders/'+checkout.requestId,'PATCH',{status:'shipped'})).status,200);
 assert.equal((await (await track(checkout.requestId,token)).json()).status,'shipped');
 assert.equal((await request('/api/admin/orders/'+checkout.requestId,'PATCH',{status:'delivered'})).status,200);
 assert.equal((await (await track(checkout.requestId,token)).json()).status,'delivered');
 assert.equal((await request('/api/admin/orders/'+checkout.requestId,'DELETE')).status,200);
 assert.equal((await track(checkout.requestId,token)).status,404);
 const legacy=await (await issue('test-delivered')).json();
 assert.match(legacy.token,/^[a-f0-9]{64}$/);assert.equal((await (await track('test-delivered',legacy.token)).json()).status,'delivered');
 assert.equal((await issue('test-cancelled')).status,409);
 // Confirmed orders can be cancelled without losing the link.
 const order2={...checkout,requestId:'e74b2284-78b6-4df0-bd83-84a6c3d89891'};
 assert.equal((await request('/api/orders','POST',order2,false)).status,201);
 assert.equal((await request('/api/admin/orders/'+order2.requestId,'PATCH',{status:'confirmed'})).status,200);
 const link2=await (await issue(order2.requestId)).json();
 assert.equal((await request('/api/admin/orders/'+order2.requestId,'PATCH',{status:'cancelled'})).status,200);
 assert.equal((await (await track(order2.requestId,link2.token)).json()).status,'cancelled');
 assert.equal((await (await issue(order2.requestId)).json()).token,link2.token);
 assert.equal((await request('/api/store')).status,200);
 db.close();
});
