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
