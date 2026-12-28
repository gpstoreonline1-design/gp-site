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
test('authenticated endpoint, accurate totals, deletion removes sales and legacy archives stay excluded',async()=>{
 const {env,db}=fixture(),origin='https://gpstore.test';
 let cookie='';
 const request=(path,method='GET',body)=>handle(new Request(origin+path,{method,headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 assert.equal((await request('/api/admin/analytics')).status,401);
 const login=await request('/api/login','POST',{username:'admin',password:env.ADMIN_PASSWORD});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
 const insertArchive=db.prepare("INSERT INTO records(section,id,data) VALUES('sales_history',?,?)");
 insertArchive.run('GP-OLD-DELETED',JSON.stringify({id:'GP-OLD-DELETED',deliveredAt:'2026-01-01T00:00:00Z',units:2,amountPaise:99000}));
 insertArchive.run('GP-TEST-DELIVERED',JSON.stringify({id:'GP-TEST-DELIVERED',deliveredAt:'2026-01-31T19:00:00Z',units:3,amountPaise:129900}));
 const first=await (await request('/api/admin/analytics')).json(),y=first.years.find(y=>y.year===2026);
 assert.equal(y.orders,1);assert.equal(y.units,3);assert.equal(y.revenuePaise,129900);assert.equal(y.months[1].orders,1);assert.equal(first.active.revenuePaise,50000);
 const del=await request('/api/admin/orders/test-delivered','DELETE');assert.equal(del.status,200);
 const second=await (await request('/api/admin/analytics')).json(),remaining=second.years.find(y=>y.year===2026);assert.equal(remaining.orders,0);assert.equal(remaining.units,0);assert.equal(remaining.revenuePaise,0);
 assert.equal(db.prepare("SELECT count(*) AS n FROM records WHERE section='sales_history' AND id='GP-TEST-DELIVERED'").get().n,0);
 assert.equal(db.prepare("SELECT count(*) AS n FROM records WHERE section='sales_history' AND id='GP-OLD-DELETED'").get().n,1);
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
 const order=admin.orders.find(o=>o.id===checkout.requestId);assert.equal(order.hasTracking,true);assert.equal(order.trackingToken,undefined);assert.equal(order.orderSection,'orders');assert.deepEqual(order.nextStatuses,['packed','cancelled']);
 assert.equal((await request('/api/admin/orders/'+checkout.requestId+'/slip','PATCH',{...checkout,slipAmount:550})).status,200);
 assert.equal((await (await track(checkout.requestId,token)).json()).finalAmount,550);
 assert.equal((await request('/api/admin/orders/'+checkout.requestId,'PATCH',{status:'shipped'})).status,409);
 assert.equal((await request('/api/admin/orders/'+checkout.requestId,'PATCH',{status:'packed'})).status,200);
 assert.equal((await (await track(checkout.requestId,token)).json()).status,'packed');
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

test('fulfillment queues, packed protection, return deductions, deletion and exact stock restoration',async()=>{
 const {env,db}=fixture(),origin='https://gpstore.test';
 let cookie='';
 const request=(path,method='GET',body)=>handle(new Request(origin+path,{method,headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const product={id:'fulfillment-test',name:'Test Variant Gadget',category:'gadgets',availability:'in_stock',type:'option',optionTitle:'Colour',trackStock:true,stock:0,price:400,mrp:500,images:[],variants:[{id:'red',color:'',value:'Red',price:400,mrp:500,stock:30,availability:'in_stock',image:''}],policyIds:[]};
 db.prepare("INSERT INTO records(section,id,data) VALUES('products',?,?)").run(product.id,JSON.stringify(product));
 const getOrder=async id=>(await (await request('/api/admin/data')).json()).orders.find(o=>o.id===id);
 const stock=()=>JSON.parse(db.prepare("SELECT data FROM records WHERE section='products' AND id=?").get(product.id).data).variants[0].stock;
 const analytics=async()=>await (await request('/api/admin/analytics')).json();
 const totals=async()=>{const a=await analytics();return a.years.reduce((x,y)=>({revenue:x.revenue+y.revenuePaise,orders:x.orders+y.orders,returns:x.returns+y.returnedOrders,deduction:x.deduction+y.returnedPaise}),{revenue:0,orders:0,returns:0,deduction:0})};
 const base={name:'Test Customer',phone:'9876543210',address:'Test building',city:'Manjeri',state:'Kerala',pin:'676121',lines:[{productId:product.id,variantId:'red',qty:2}],expectedTotal:800};
 let idCount=0;
 const newOrder=async()=>{const id='e74b2284-78b6-4df0-bd83-'+String(++idCount).padStart(12,'0');assert.equal((await request('/api/orders','POST',{...base,requestId:id})).status,201);return id};
 const mark=(id,status,extra={})=>request('/api/admin/orders/'+id,'PATCH',{status,...extra});
 const remove=id=>request('/api/admin/orders/'+id,'DELETE');
 const link=async id=>(await (await request('/api/admin/orders/'+id+'/tracking-link','POST',{})).json()).token;
 const track=async (id,token)=>request('/api/tracking/open','POST',{id,token});
 const ok=async res=>assert.equal((await res).status,200);
 const login=await request('/api/login','POST',{username:'admin',password:env.ADMIN_PASSWORD});
 assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
 const initial=await totals();
 const id=await newOrder();let o=await getOrder(id);
 assert.equal(o.orderSection,'enquiries');assert.deepEqual(o.nextStatuses,['confirmed','cancelled']);assert.equal(stock(),30);
 await ok(mark(id,'confirmed'));o=await getOrder(id);assert.equal(o.orderSection,'orders');assert.deepEqual(o.nextStatuses,['packed','cancelled']);assert.equal(stock(),28);
 assert.ok(o.confirmedAt);assert.equal(o.canTrack,true);assert.equal(o.canDelete,false);
 const token=await link(id);
 assert.equal((await mark(id,'delivered')).status,409);assert.equal((await mark(id,'confirmed')).status,409);assert.equal(stock(),28);
 await ok(mark(id,'packed'));o=await getOrder(id);assert.equal(o.status,'packed');assert.ok(o.packedAt);assert.deepEqual(o.nextStatuses,['shipped','cancelled']);assert.equal(stock(),28);
 assert.equal((await (await track(id,token)).json()).status,'packed');
 assert.equal((await analytics()).active.packed,1);
 assert.deepEqual(await totals(),initial);
 assert.equal((await remove(id)).status,409);
 assert.notEqual((await request('/api/admin/products/'+product.id,'DELETE')).status,200);
 await ok(mark(id,'shipped'));await ok(mark(id,'delivered'));o=await getOrder(id);
 assert.deepEqual(o.nextStatuses,['returned']);assert.equal(o.canDelete,true);assert.equal(stock(),28);
 assert.deepEqual(await totals(),{...initial,revenue:initial.revenue+80000,orders:initial.orders+1});
 // Edited final amount is the recognized sale and return deduction.
 await ok(request('/api/admin/orders/'+id+'/slip','PATCH',{...base,slipAmount:925}));
 assert.equal((await totals()).revenue,initial.revenue+92500);
 await ok(mark(id,'returned',{restock:true}));o=await getOrder(id);assert.equal(o.status,'returned');assert.equal(o.orderSection,'orders');assert.equal(o.canTrack,true);assert.equal(o.returnRestocked,true);assert.equal(stock(),30);
 assert.equal((await (await track(id,token)).json()).status,'returned');
 assert.deepEqual(await totals(),{...initial,returns:initial.returns+1,deduction:initial.deduction+92500});
 assert.equal((await mark(id,'returned',{restock:true})).status,409);assert.equal(stock(),30);
 await ok(remove(id));assert.equal(await getOrder(id),undefined);assert.equal((await track(id,token)).status,404);assert.deepEqual(await totals(),initial);assert.equal(stock(),30);
 // Confirmed / packed cancellations automatically release reserved stock.
 const c=await newOrder();await ok(mark(c,'confirmed'));await ok(mark(c,'packed'));assert.equal(stock(),28);
 await ok(mark(c,'cancelled'));assert.equal(stock(),30);assert.equal((await getOrder(c)).orderSection,'orders');assert.deepEqual(await totals(),initial);
 await ok(remove(c));assert.equal(stock(),30);
 // Shipped cancellation only restocks physically recovered items.
 const s=await newOrder();await ok(mark(s,'confirmed'));await ok(mark(s,'packed'));await ok(mark(s,'shipped'));await ok(mark(s,'cancelled',{restock:false}));assert.equal(stock(),28);await ok(remove(s));assert.equal(stock(),28);
 // Return before delivery can restock, but no sales deduction is invented.
 const r=await newOrder();await ok(mark(r,'confirmed'));await ok(mark(r,'packed'));await ok(mark(r,'shipped'));await ok(mark(r,'returned',{restock:true}));assert.equal(stock(),28);assert.deepEqual(await totals(),initial);
 await ok(remove(r));assert.equal(stock(),28);
 // Pending deletion / cancellation never alters inventory or enters Orders.
 const p=await newOrder();await ok(mark(p,'cancelled'));assert.equal((await getOrder(p)).orderSection,'enquiries');assert.equal((await getOrder(p)).canTrack,false);await ok(remove(p));
 const p2=await newOrder();await ok(remove(p2));assert.equal(stock(),28);
 // Deleting a delivered order removes the delivered revenue, but does not
 // put the physically delivered units back into inventory.
 const d=await newOrder();await ok(mark(d,'confirmed'));await ok(mark(d,'packed'));await ok(mark(d,'shipped'));await ok(mark(d,'delivered'));assert.equal((await totals()).revenue,initial.revenue+80000);
 await ok(remove(d));assert.deepEqual(await totals(),initial);assert.equal(stock(),26);
 db.close();
});

test('public image cache reuses immutable uploads and validates deletion with ETags',async()=>{
 const {env,db}=fixture(),origin='https://gpstore.test',id='e'.repeat(64);
 db.prepare("INSERT INTO media(id,type,bytes) VALUES(?,?,?)").run(id,'image/webp',new Uint8Array([5,6,7,8]));
 const request=headers=>handle(new Request(origin+'/api/media/'+id,{headers}),env);
 const response=await request({});assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/webp');
 assert.equal(response.headers.get('cache-control'),'public, max-age=300, must-revalidate');
 const etag=response.headers.get('etag');assert.equal(etag,'"'+id+'"');assert.deepEqual([...new Uint8Array(await response.arrayBuffer())],[5,6,7,8]);
 const unchanged=await request({'If-None-Match':'W/'+etag});assert.equal(unchanged.status,304);assert.equal((await unchanged.arrayBuffer()).byteLength,0);
 const changed=await request({'If-None-Match':'"other"'});assert.equal(changed.status,200);
 db.prepare('DELETE FROM media WHERE id=?').run(id);
 assert.equal((await request({'If-None-Match':etag})).status,404);
 db.close();
});
