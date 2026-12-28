import {makeAnalytics} from './analytics.js';
import {isProductImage,isReviewImage} from './product-images.js';
import {safeUser,newId,needed,textValue,amount,find,publicStore,validate,stockSale,demoAssets,demoNames,isDemoProduct} from './logic.js';

const sections=['categories','products','policies','banners','offers','reels','orders','sales_history'];
const publicSections=sections.filter(s=>!['orders','sales_history'].includes(s));
const enc=new TextEncoder(), hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',typeof s==='string'?enc.encode(s):s));
const secretEqual=async (a,b)=>{const x=await digest(String(a)),y=await digest(String(b));let n=0;for(let i=0;i<x.length;i++)n|=x.charCodeAt(i)^y.charCodeAt(i);return n===0};
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...headers}});
const sql=(db,q,...args)=>db.prepare(q).bind(...args);
const cookie=(token,age)=>'gp_admin='+token+'; Max-Age='+age+'; Path=/api; Secure; HttpOnly; SameSite=Strict';
const owner=env=>({id:'owner',name:'Store administrator',username:env.ADMIN_USERNAME||'admin',role:'admin',active:true});
const tokenFrom=req=>req.headers.get('Cookie')?.match(/(?:^|;\s*)gp_admin=([a-f0-9]{64})(?:;|$)/)?.[1]||'';
const statusTransitions={pending:['confirmed','cancelled'],confirmed:['packed','cancelled'],packed:['shipped','cancelled'],shipped:['delivered','returned','cancelled'],delivered:['returned'],returned:[],cancelled:[]};
const openStatuses=['pending','confirmed','packed','shipped'];
const deletableStatuses=['pending','cancelled','delivered','returned'];
const whatsapp='919400649499';
const trackingToken=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const validTrackingToken=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const trackable=o=>['confirmed','packed','shipped','delivered','returned'].includes(o.status)||(o.status==='cancelled'&&(validTrackingToken(o.trackingToken)||!!o.confirmedAt));
const orderSection=o=>o.status==='pending'||(o.status==='cancelled'&&!trackable(o))?'enquiries':'orders';
function restoreOrderStock(state,o){
 // Validate every originally tracked item before changing stock. Returned
 // items may have been removed from the catalogue after delivery.
 const items=[];
 for(const l of o.lines){
  if(!l.tracked)continue;
  const p=find(state,'products',l.productId),v=l.variantId?p?.variants.find(v=>v.id===l.variantId):p;
  if(!v||(!l.variantId&&p.type!=='simple')||!Number.isSafeInteger(v.stock)||!Number.isSafeInteger(l.qty)||l.qty<1)fail('Cannot restock a removed or changed product/variant. Restore it first or record the return without restocking.',409);
  if(!Number.isSafeInteger(v.stock+l.qty))fail('Invalid stock quantity',409);
  items.push([v,l.qty]);
 }
 for(const [v,qty] of items)v.stock+=qty;
}
function publicTracking(o){
 return {reference:o.reference,status:o.status,createdAt:o.createdAt,updatedAt:o.updatedAt||o.deliveredAt||o.createdAt,
  lines:o.lines.map(({name,option,qty,price,subtotal})=>({name,option:option||'',qty,price,subtotal})),
  total:o.total,finalAmount:o.slipAmount??null};
}
// One-time additive repair for stores that did not run migration 0003.
// The durable marker prevents a deliberately deleted Equipment category from reappearing.
async function ensureEquipment(db){
 const marker='equipment-v1';
 const category={id:'equipment',name:'Equipment',image:'assets/category-equipment.webp',description:'',active:true,sort:4};
 const trending={id:'trending',name:'Trending Products',image:'assets/category-1.webp',description:'',active:true,sort:0};
 const absent="NOT EXISTS (SELECT 1 FROM records WHERE section='_setup' AND id=?)";
 await db.batch([
  sql(db,"INSERT OR IGNORE INTO records(section,id,data) SELECT 'categories',?,? WHERE "+absent,category.id,JSON.stringify(category),marker),
  sql(db,"INSERT OR IGNORE INTO records(section,id,data) SELECT 'categories',?,? WHERE "+absent,trending.id,JSON.stringify(trending),marker),
  sql(db,"UPDATE records SET data=json_set(data,'$.active',json('true')) WHERE section='categories' AND id='equipment' AND json_extract(data,'$.active')=0 AND "+absent,marker),
  sql(db,"UPDATE records SET data=json_set(data,'$.image','assets/category-0.webp') WHERE section='categories' AND id='gadgets' AND EXISTS (SELECT 1 FROM records t WHERE t.section='categories' AND t.id='trending' AND json_extract(t.data,'$.image')='assets/category-0.webp') AND "+absent,marker),
  sql(db,"UPDATE records SET data=json_set(data,'$.image','assets/category-1.webp') WHERE section='categories' AND id='trending' AND json_extract(data,'$.image')='assets/category-0.webp' AND "+absent,marker),
  sql(db,"UPDATE revision SET version=version+1 WHERE id=1 AND "+absent,marker),
  sql(db,"INSERT OR IGNORE INTO records(section,id,data) VALUES('_setup',?,'{}')",marker)
 ]);
}
// Clean up only the original marked demo products. Preserve active enquiries,
 // actual products, customer details, and any product that was repurposed with a real photo.
async function removeOriginalDemoProducts(db){
 const marker='demo-cleanup-v2',assets=JSON.stringify(demoAssets),names=JSON.stringify(demoNames);
 const absent="NOT EXISTS (SELECT 1 FROM records WHERE section='_setup' AND id=?)";
 const eligible="p.section='products' AND EXISTS (SELECT 1 FROM json_each(?) d WHERE d.key=p.id AND d.value=json_extract(p.data,'$.images[0]')) AND (EXISTS (SELECT 1 FROM json_each(p.data,'$.policyIds') WHERE value='demo-policy') OR EXISTS (SELECT 1 FROM json_each(?) n WHERE n.key=p.id AND n.value=lower(trim(json_extract(p.data,'$.name'))))) AND NOT EXISTS (SELECT 1 FROM records o,json_each(o.data,'$.lines') l WHERE o.section='orders' AND json_extract(o.data,'$.status') IN ('pending','confirmed','packed','shipped') AND json_extract(l.value,'$.productId')=p.id)";
 await db.batch([
  sql(db,"DELETE FROM records WHERE section='offers' AND json_extract(data,'$.productId') IN (SELECT p.id FROM records p WHERE "+eligible+") AND "+absent,assets,names,marker),
  sql(db,"DELETE FROM records AS p WHERE "+eligible+" AND "+absent,assets,names,marker),
  sql(db,"DELETE FROM records WHERE section='policies' AND id='demo-policy' AND NOT EXISTS (SELECT 1 FROM records p,json_each(p.data,'$.policyIds') WHERE p.section='products' AND value='demo-policy') AND "+absent,marker),
  sql(db,"DELETE FROM records WHERE section='banners' AND coalesce(json_extract(data,'$.link'),'')='' AND ((id='opening' AND json_extract(data,'$.image')='assets/banner-opening.webp' AND json_extract(data,'$.alt')='Online ordering coming soon') OR (id='progress' AND json_extract(data,'$.image')='assets/banner-progress.webp' AND json_extract(data,'$.alt')='Work in progress')) AND "+absent,marker),
  sql(db,"UPDATE revision SET version=version+1 WHERE id=1 AND "+absent,marker),
  sql(db,"INSERT OR IGNORE INTO records(section,id,data) VALUES('_setup',?,'{}')",marker)
 ]);
}
async function snapshot(db,all=true,orderId=null){
 const setup=await sql(db,"SELECT id FROM records WHERE section='_setup' AND id IN ('equipment-v1','demo-cleanup-v2')").all();
 if(!setup.results.some(r=>r.id==='equipment-v1'))await ensureEquipment(db);
 if(!setup.results.some(r=>r.id==='demo-cleanup-v2'))await removeOriginalDemoProducts(db);
 const list=all?sections:publicSections;
 const [rev,rows]=await db.batch([sql(db,'SELECT version FROM revision WHERE id=1'),sql(db,'SELECT section,data FROM records WHERE section IN ('+list.map(()=>'?').join(',')+')'+(orderId?' OR (section=\'orders\' AND id=?)':'')+' ORDER BY rowid',...list,...(orderId?[orderId]:[]))]);
 if(!rev.results[0])fail('Database setup incomplete',503);
 const state=Object.fromEntries(sections.map(k=>[k,[]]));
 for(const r of rows.results)state[r.section].push(JSON.parse(r.data));
 return {state,version:rev.results[0].version};
}
const mediaIds=value=>[...new Set((JSON.stringify(value)||'').match(/\/api\/media\/[a-f0-9]{64}/g)||[])].map(v=>v.slice(-64));
const unreferencedMedia=(db,ids)=>sql(db,"DELETE FROM media WHERE id IN (SELECT value FROM json_each(?)) AND NOT EXISTS (SELECT 1 FROM records WHERE instr(data,'/api/media/'||media.id)>0)",JSON.stringify(ids));
async function commit(db,before,after,version){
 const ops=[];
 for(const section of sections){
  const current=new Map(before[section].map(x=>[x.id,JSON.stringify(x)]));
  for(const x of after[section]){
   const value=JSON.stringify(x);
   if(current.get(x.id)!==value)ops.push(sql(db,'INSERT INTO records(section,id,data) VALUES(?,?,?) ON CONFLICT(section,id) DO UPDATE SET data=excluded.data',section,x.id,value));
   current.delete(x.id);
  }
  for(const id of current.keys())ops.push(sql(db,'DELETE FROM records WHERE section=? AND id=?',section,id));
 }
 // Delete image blobs when a saved record drops its last reference. Product
 // removal also removes all reviews and unused customer review invitations.
 const removedProducts=before.products.filter(p=>!after.products.some(x=>x.id===p.id)).map(p=>p.id);
 const retainedMedia=new Set(mediaIds(after)),dropped=mediaIds(before).filter(id=>!retainedMedia.has(id));
 for(const productId of removedProducts){
  ops.push(sql(db,"DELETE FROM media WHERE id IN (SELECT substr(json_extract(data,'$.image'),12) FROM records WHERE section='product_reviews' AND json_extract(data,'$.productId')=?) AND NOT EXISTS (SELECT 1 FROM records r WHERE instr(r.data,'/api/media/'||media.id)>0 AND NOT (r.section='product_reviews' AND json_extract(r.data,'$.productId')=?))",productId,productId));
  ops.push(sql(db,"DELETE FROM records WHERE section IN ('product_reviews','review_invites') AND json_extract(data,'$.productId')=?",productId));
 }
 if(dropped.length)ops.push(unreferencedMedia(db,dropped));
 if(!ops.length)return;
 if(ops.length>90)fail('Too many changes at once; split this update');
 // CHECK constraint aborts the whole atomic D1 batch if another request committed first.
 const guard=sql(db,'INSERT INTO write_guard(ok) VALUES(CASE WHEN (SELECT version FROM revision WHERE id=1)=? THEN 1 ELSE 0 END)',version);
 try{await db.batch([guard,...ops,sql(db,'UPDATE revision SET version=version+1 WHERE id=1'),sql(db,'DELETE FROM write_guard')])}
 catch(e){if(/CHECK constraint|write_guard/i.test(String(e)))fail('Store changed while saving. Refresh and retry.',409);throw e}
}
async function rateLimit(db,req,scope,max,seconds){
 // Cloudflare supplies CF-Connecting-IP in production.
 const ip=req.headers.get('CF-Connecting-IP')||'local';
 const now=Math.floor(Date.now()/1000),key=scope+':'+await digest(ip);
 const r=await sql(db,'INSERT INTO limits(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count',key,now+seconds,now,now).first();
 if(r.count===1)await sql(db,'DELETE FROM limits WHERE expires<=?',now).run();
 if(r.count>max)fail('Too many requests. Please try again later.',429);
}
async function sessionUser(db,req,env){
 const token=tokenFrom(req);if(!token)return null;
 const s=await sql(db,'SELECT employee FROM sessions WHERE token=? AND expires>?',await digest(token),Date.now()).first();
 if(!s)return null;
 return s.employee==='owner'&&env.ADMIN_PASSWORD&&env.ADMIN_PASSWORD.length>=14?owner(env):null;
}
async function readBody(req){
 if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))fail('JSON request required',415);
 if(Number(req.headers.get('Content-Length'))>1000000)fail('Request too large',413);
 const reader=req.body?.getReader();if(!reader)fail('Request body required');let size=0,parts=[];
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>1000000){await reader.cancel();fail('Request too large',413)}parts.push(value)}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length}
 let body;try{body=JSON.parse(new TextDecoder().decode(bytes))}catch{fail('Invalid JSON')}
 if(!body||typeof body!=='object'||Array.isArray(body))fail('Invalid request');
 return body;
}
const fmt=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
function whatsappLink(o){
 const c=o.customer;
 const message=['GPSTORE order enquiry', 'Reference: '+o.reference, '', ...o.lines.map((l,i)=>(i+1)+'. '+l.name+(l.option?' ('+l.option+')':'')+' × '+l.qty+' — '+fmt(l.subtotal)),'','Subtotal: '+fmt(o.total),'Shipping / final total: to be confirmed by GPSTORE.','','Name: '+c.name,'Phone: '+c.phone,'Address: '+c.address+', '+c.city+', '+c.state+' - '+c.pin,...(c.note?['Note: '+c.note]:[])].join('\n');
 return 'https://wa.me/'+whatsapp+'?text='+encodeURIComponent(message);
}
function shippingDetails(b){
 const recipient={name:needed(b.name,120),phone:String(b.phone||'').replace(/[\s()-]/g,''),address:needed(b.address,500),city:needed(b.city,100),state:needed(b.state,100),pin:needed(b.pin,6)};
 if(!/^(?:\+91)?[6-9]\d{9}$/.test(recipient.phone)||!/^\d{6}$/.test(String(b.pin||'')))fail('Enter a valid Indian mobile number and six-digit PIN');
 return recipient;
}
function validateProductImages(b){if(!Array.isArray(b.images)||b.images.length>12||!Array.isArray(b.variants)||b.variants.length>250||!Array.isArray(b.policyIds))fail('Invalid product data');}
// Do not allow a general upload or external URL to bypass the product-image
// rule. Keep already-saved legacy images editable, without altering their bytes.
async function validateNewProductPhotos(db,item,current){
 const urls=p=>[...(p?.images||[]),...(p?.variants||[]).map(v=>v.image)].filter(Boolean);
 const existing=new Set(urls(current));
 const added=[...new Set(urls(item))].filter(url=>!existing.has(url));
 const ids=added.map(url=>{const m=url.match(/^\/api\/media\/([a-f0-9]{64})$/);if(!m)fail('Upload images at exactly 750 × 1000 px');return m[1]});
 for(let i=0;i<ids.length;i+=16){
  const group=ids.slice(i,i+16);
  const rows=(await sql(db,'SELECT id,type,substr(bytes,1,65536) AS bytes FROM media WHERE id IN ('+group.map(()=>'?').join(',')+')',...group).all()).results;
  if(rows.length!==group.length||rows.some(row=>!isProductImage(new Uint8Array(row.bytes),row.type)))fail('Every new product and variant image must be exactly 750 × 1000 px');
 }
}
// Product reviews use their own records section, not orders.
const productReviewSection='product_reviews';
function customerMessage(b){
 const name=typeof b.name==='string'?b.name.trim():'';
 const description=typeof b.description==='string'?b.description.trim():'';
 const rating=Number(b.rating);
 if(!name||name.length>100)fail('Enter your name (up to 100 characters)');
 if(!Number.isInteger(rating)||rating<1||rating>5)fail('Choose a rating from 1 to 5 stars');
 if(!description||description.length>1000)fail('Enter a review of 1–1000 characters');
 return {name,rating,description};
}
async function visibleProduct(db,id){
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))fail('Product not found',404);
 const row=await sql(db,"SELECT data FROM records WHERE section='products' AND id=?",id).first();
 const p=row&&JSON.parse(row.data);
 if(!p||p.availability==='hidden'||isDemoProduct(p))fail('Product not found',404);
 const cat=await sql(db,"SELECT data FROM records WHERE section='categories' AND id=?",p.category).first();
 if(!cat||JSON.parse(cat.data).active===false)fail('Product not found',404);
 return p;
}
const pageOffset=url=>Math.min(1000000,Math.max(0,Math.floor(Number(url.searchParams.get('offset'))||0)));
function publicReview(r){return {id:r.id,name:r.name,rating:r.rating,description:r.description,image:r.image||'',createdAt:r.createdAt}}
async function readProductReviews(db,p,url){
 const offset=pageOffset(url),where="section=? AND json_extract(data,'$.productId')=? AND coalesce(json_extract(data,'$.hidden'),0)=0",args=[productReviewSection,p.id];
 const [summary,page]=await db.batch([sql(db,"SELECT count(*) AS total,avg(json_extract(data,'$.rating')) AS average FROM records WHERE "+where,...args),sql(db,'SELECT data FROM records WHERE '+where+' ORDER BY rowid DESC LIMIT 13 OFFSET ?',...args,offset)]);
 const meta=summary.results[0],items=page.results.slice(0,12).map(r=>publicReview(JSON.parse(r.data)));
 return {product:{id:p.id,name:p.name,image:p.images?.[0]||''},total:meta.total,average:meta.average||0,items,next:page.results.length>12?offset+12:null};
}
// Admin-issued, single-use invitations. Only the hash is stored; no token
// appears in the product catalogue, public review list, or public SEO markup.
async function reviewInvite(db,b){
 if(typeof b.token!=='string'||!/^[a-f0-9]{64}$/.test(b.token))fail('Open the review link shared by GPSTORE.',403);
 const id=await digest(b.token),row=await sql(db,"SELECT data FROM records WHERE section='review_invites' AND id=?",id).first(),invite=row&&JSON.parse(row.data);
 if(!invite||invite.productId!==b.productId||invite.expires<Date.now())fail('This review link is invalid, expired or already used.',410);
 return {id,product:await visibleProduct(db,invite.productId)};
}
async function reviewPhoto(data){
 if(!data)return null;
 const m=String(data).match(/^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
 if(!m)fail('Choose a PNG, JPEG or WebP review photo');
 let bytes;try{bytes=Uint8Array.from(atob(m[3]),c=>c.charCodeAt(0))}catch{fail('Invalid image')}
 if(!bytes.length||bytes.length>500000||!isReviewImage(bytes,m[1]))fail('Review images must be 1000 × 750 px and under 500 KB');
 return {id:hex(crypto.getRandomValues(new Uint8Array(32))),type:m[1],bytes};
}
async function saveProductReview(db,invite,b){
 const message=customerMessage(b),p=invite.product,photo=await reviewPhoto(b.image),id=hex(crypto.getRandomValues(new Uint8Array(32)));
 const item={id,productId:p.id,productName:p.name,...message,image:photo?'/api/media/'+photo.id:'',createdAt:new Date().toISOString(),hidden:false};
 const guard=sql(db,"INSERT INTO write_guard(ok) VALUES(CASE WHEN EXISTS(SELECT 1 FROM records WHERE section='review_invites' AND id=? AND json_extract(data,'$.expires')>=?) AND EXISTS(SELECT 1 FROM records WHERE section='products' AND id=? AND json_extract(data,'$.availability')<>'hidden') THEN 1 ELSE 0 END)",invite.id,Date.now(),p.id);
 const ops=[guard];
 if(photo)ops.push(sql(db,'INSERT INTO media(id,type,bytes) VALUES(?,?,?)',photo.id,photo.type,photo.bytes.buffer));
 ops.push(sql(db,'INSERT INTO records(section,id,data) VALUES(?,?,?)',productReviewSection,id,JSON.stringify(item)),sql(db,"DELETE FROM records WHERE section='review_invites' AND id=?",invite.id),sql(db,'DELETE FROM write_guard'));
 try{await db.batch(ops)}catch(e){if(/CHECK constraint|write_guard/i.test(String(e)))fail('This review link is invalid or already used.',410);throw e}
 return {ok:true};
}
async function adminMessages(db,section,url){
 const offset=pageOffset(url),q=(url.searchParams.get('q')||'').trim().toLowerCase().slice(0,150),rating=url.searchParams.get('rating');
 let where='section=?',args=[section];
 if(q){where+=' AND instr(lower(data),?)>0';args.push(q)}
 if(/^[1-5]$/.test(rating||'')){where+=" AND json_extract(data,'$.rating')=?";args.push(Number(rating))}
 const rows=(await sql(db,'SELECT data FROM records WHERE '+where+' ORDER BY rowid DESC LIMIT 51 OFFSET ?',...args,offset).all()).results;
 return {items:rows.slice(0,50).map(r=>{const {phone,...review}=JSON.parse(r.data);return review}),next:rows.length>50?offset+50:null};
}
export async function handle(req,env){
 try{
  const db=env.DB;if(!db)fail('Database binding DB is not configured',503);
  const url=new URL(req.url),path=url.pathname,method=req.method;
  if(!['GET','POST','PUT','PATCH','DELETE'].includes(method))fail('Method not allowed',405);
  if(method!=='GET'&&(req.headers.get('Origin')!==url.origin||req.headers.get('Sec-Fetch-Site')==='cross-site'))fail('Cross-origin request rejected',403);
  const media=path.match(/^\/api\/media\/([a-f0-9]{64})$/);
  if(media&&method==='GET'){
   // Uploaded image IDs are immutable (uploads always receive a fresh ID).
   // Reuse the browser's copy briefly, and verify existence before a 304 so
   // deleted media cannot be incorrectly validated after the cache expires.
   const id=media[1],etag='"'+id+'"',headers={'Cache-Control':'public, max-age=300, must-revalidate','ETag':etag,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"};
   const tags=(req.headers.get('If-None-Match')||'').split(',').map(t=>t.trim().replace(/^W\//,''));
   if(tags.includes(etag)||tags.includes('*')){
    const exists=await sql(db,'SELECT id FROM media WHERE id=?',id).first();if(!exists)fail('Image not found',404);
    return new Response(null,{status:304,headers});
   }
   const row=await sql(db,'SELECT type,bytes FROM media WHERE id=?',id).first();
   if(!row)fail('Image not found',404);
   return new Response(new Uint8Array(row.bytes),{headers:{...headers,'Content-Type':row.type}});
  }
  if(path==='/api/store'&&method==='GET'){return json(publicStore((await snapshot(db,false)).state))}
  if(path==='/api/login'&&method==='POST'){
   await rateLimit(db,req,'login',10,900);
   if(!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<14)fail('Admin setup required',503);
   const b=await readBody(req), username=String(b.username||'').trim().toLowerCase(),password=String(b.password||'');
   if(password.length>256)fail('Incorrect username or password',401);
   let u=null;
   if(username===owner(env).username.toLowerCase()){
    if(await secretEqual(password,env.ADMIN_PASSWORD))u=owner(env);
   }
   if(!u)fail('Incorrect username or password',401);
   const token=hex(crypto.getRandomValues(new Uint8Array(32)));
   await db.batch([sql(db,'DELETE FROM sessions WHERE expires<=?',Date.now()),sql(db,'DELETE FROM limits WHERE expires<=?',Math.floor(Date.now()/1000)),sql(db,'INSERT INTO sessions VALUES(?,?,?)',await digest(token),u.id,Date.now()+86400000)]);
   return json({user:safeUser(u)},200,{'Set-Cookie':cookie(token,86400)});
  }
  if(path==='/api/logout'&&method==='POST'){
   const token=tokenFrom(req);if(token)await sql(db,'DELETE FROM sessions WHERE token=?',await digest(token)).run();
   return json({ok:true},200,{'Set-Cookie':cookie('',0)});
  }
  if(path==='/api/orders'&&method==='POST'){
   await rateLimit(db,req,'enquiry',20,600);
   const b=await readBody(req);
   if(!/^[a-f0-9-]{36}$/i.test(b.requestId||''))fail('Invalid request reference');
   const customer={...shippingDetails(b),note:textValue(b.note,300)};
   if(!Array.isArray(b.lines)||b.lines.length>25||b.lines.some(l=>!l||typeof l.productId!=='string'||typeof l.variantId!=='string'))fail('Select valid products (up to 25 items per enquiry)');
   const fingerprint=await digest(JSON.stringify({customer,lines:b.lines,expectedTotal:b.expectedTotal}));
   for(let attempt=0;attempt<3;attempt++){
    // Check idempotency without disclosing other customer details.
    const {state,version}=await snapshot(db,false,b.requestId),existing=find(state,'orders',b.requestId);
    if(existing){if(existing.fingerprint!==fingerprint)fail('Reference already used',409);return json({reference:existing.reference,total:existing.total,whatsappUrl:whatsappLink(existing)})}
    const after=structuredClone(state),sale=stockSale(after,b.lines,false,false);
    if(amount(b.expectedTotal)!==sale.total)fail('Price changed. Refresh checkout before placing your enquiry.',409);
    const o={id:b.requestId,reference:'GP-'+newId().replaceAll('-','').slice(0,12).toUpperCase(),createdAt:new Date().toISOString(),status:'pending',customer,...sale,fingerprint};
    if(whatsappLink(o).length>7500)fail('Enquiry is too long for WhatsApp. Split it into smaller requests.');after.orders.push(o);
    try{await commit(db,state,after,version);return json({reference:o.reference,total:o.total,whatsappUrl:whatsappLink(o)},201)}catch(e){if(e.status!==409||attempt===2)throw e}
   }
  }
  // A tracking link is a private, reusable capability; never look up an order
  // by its short public reference or include recipient information in this response.
  if(path==='/api/tracking/open'&&method==='POST'){
   await rateLimit(db,req,'tracking-open',180,600);
   const b=await readBody(req);
   if(typeof b.id!=='string'||!/^[-\w]{1,100}$/.test(b.id)||!validTrackingToken(b.token))fail('Tracking link is invalid or no longer available.',404);
   const row=await sql(db,"SELECT data FROM records WHERE section='orders' AND id=?",b.id).first();
   const o=row&&JSON.parse(row.data);
   if(!o||!trackable(o)||!validTrackingToken(o.trackingToken)||!await secretEqual(o.trackingToken,b.token))fail('Tracking link is invalid or no longer available.',404);
   return json(publicTracking(o));
  }
  // Former delivery-review endpoints are retired. Old records stay private.
  if(path==='/api/reviews/open'||path==='/api/reviews/submit')fail('Order review links have been retired. Ask GPSTORE for a product review link.',410);
  const reviewRoute=path.match(/^\/api\/product-reviews\/([\w-]+)$/);
  if(reviewRoute){
   if(method!=='GET')fail('Use the private product review link shared by GPSTORE.',403);
   return json(await readProductReviews(db,await visibleProduct(db,reviewRoute[1]),url));
  }
  if((path==='/api/review-link/open'||path==='/api/review-link/submit')&&method==='POST'){
   await rateLimit(db,req,path.endsWith('/open')?'review-link-open':'review-link-submit',path.endsWith('/open')?80:12,600);
   const body=await readBody(req),invite=await reviewInvite(db,body);
   if(path.endsWith('/open'))return json({product:{id:invite.product.id,name:invite.product.name,image:invite.product.images?.[0]||''}});
   return json(await saveProductReview(db,invite,body),201);
  }
  if(path==='/api/feedback'||path==='/api/admin/feedback'||path.startsWith('/api/admin/feedback/'))fail('Store feedback has been removed.',410);
  const u=await sessionUser(db,req,env);
  if(!u)fail('Admin sign-in required',401);
  if(path==='/api/me'&&method==='GET')return json({user:safeUser(u)});
  const issue=path.match(/^\/api\/admin\/products\/([\w-]+)\/review-invite$/);
  if(issue&&method==='POST'){
   const p=await visibleProduct(db,issue[1]),token=hex(crypto.getRandomValues(new Uint8Array(32))),id=await digest(token),expires=Date.now()+30*86400000;
   await db.batch([sql(db,"DELETE FROM records WHERE section='review_invites' AND json_extract(data,'$.expires')<?",Date.now()),sql(db,"INSERT INTO records(section,id,data) VALUES('review_invites',?,?)",id,JSON.stringify({productId:p.id,expires}))]);
   return json({token,expires},201);
  }
  const removeMedia=path.match(/^\/api\/admin\/media\/([a-f0-9]{64})$/);
  if(removeMedia&&method==='DELETE'){await unreferencedMedia(db,[removeMedia[1]]).run();return json({ok:true})}
  if(method==='GET'&&path==='/api/admin/product-reviews')return json(await adminMessages(db,productReviewSection,url));
  const moderation=path.match(/^\/api\/admin\/(product-reviews)\/([a-f0-9-]{36,64})$/i);
  if(moderation){
   const section=productReviewSection,id=moderation[2];
   if(method==='PATCH'&&section===productReviewSection){
    const body=await readBody(req);if(typeof body.hidden!=='boolean')fail('Invalid review visibility');
    const r=await sql(db,"UPDATE records SET data=json_set(data,'$.hidden',json(?)) WHERE section=? AND id=?",JSON.stringify(body.hidden),section,id).run();
    if(!r.meta?.changes)fail('Review not found',404);return json({ok:true});
   }
   if(method==='DELETE'){
    const row=await sql(db,'SELECT data FROM records WHERE section=? AND id=?',section,id).first();
    if(!row)fail('Review not found',404);
    await db.batch([sql(db,'DELETE FROM records WHERE section=? AND id=?',section,id),unreferencedMedia(db,mediaIds(JSON.parse(row.data)))]);
    return json({ok:true});
   }
   fail('Method not allowed',405);
  }

  if(path==='/api/admin/upload'&&method==='POST'){
   const b=await readBody(req);const m=String(b.data||'').match(/^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
   if(!m)fail('Choose a PNG, JPEG or WebP image');let bytes;try{bytes=Uint8Array.from(atob(m[3]),c=>c.charCodeAt(0))}catch{fail('Invalid image')}
   if(!bytes.length||bytes.length>500000)fail('Compressed image must be under 500 KB');
   const sig=String.fromCharCode(...bytes.slice(0,12));
   if(m[2]==='png'&&!(sig.startsWith('\x89PNG\r\n\x1a\n'))||m[2]==='jpeg'&&!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||m[2]==='webp'&&!(sig.startsWith('RIFF')&&sig.slice(8,12)==='WEBP'))fail('Image type does not match file content');
   if(b.purpose==='product'&&!isProductImage(bytes,m[1]))fail('Product images must be exactly 750 × 1000 px');
   const id=hex(crypto.getRandomValues(new Uint8Array(32)));
   await sql(db,'INSERT INTO media(id,type,bytes) VALUES(?,?,?)',id,m[1],bytes.buffer).run();
   return json({url:'/api/media/'+id});
  }
  const {state,version}=await snapshot(db,true);
  if(path==='/api/admin/analytics'&&method==='GET')return json(makeAnalytics(state.orders));
  if(path==='/api/admin/data'&&method==='GET'){
   const products=state.products.filter(p=>!isDemoProduct(p)),ids=new Set(products.map(p=>p.id));
   return json({user:safeUser(u),products,categories:state.categories,policies:state.policies.filter(p=>p.id!=='demo-policy'),banners:state.banners,reels:state.reels,offers:state.offers.filter(o=>ids.has(o.productId)),orders:state.orders.map(({fingerprint,reviewToken,reviews,trackingToken,...o})=>({...o,hasTracking:validTrackingToken(trackingToken),canTrack:trackable({...o,trackingToken}),orderSection:orderSection({...o,trackingToken}),nextStatuses:statusTransitions[o.status]||[],canDelete:deletableStatuses.includes(o.status)}))});
  }
  if(method==='GET')fail('Unknown action',404);
  const after=structuredClone(state),b=method==='DELETE'?{}:await readBody(req);
  let result={ok:true};
  {let m;
   if(path.endsWith('/review-link'))fail('Order review links have been retired.',410);
   else if((m=path.match(/^\/api\/admin\/orders\/([\w-]+)\/tracking-link$/))&&method==='POST'){
    const o=find(after,'orders',m[1]);if(!o)fail('Enquiry not found',404);
    if(!trackable(o))fail('Confirm the order before sharing a tracking link.',409);
    // Also handles already-confirmed orders created before this feature.
    if(!validTrackingToken(o.trackingToken))o.trackingToken=trackingToken();
    result={id:o.id,token:o.trackingToken};
   }
   else if((m=path.match(/^\/api\/admin\/orders\/([\w-]+)\/slip$/))&&method==='PATCH'){
    const o=find(after,'orders',m[1]);if(!o)fail('Enquiry not found',404);
    o.shipping=shippingDetails(b);
    if(b.slipAmount!==undefined){
     if(!['number','string'].includes(typeof b.slipAmount)||String(b.slipAmount).trim()==='')fail('Enter a valid slip amount');
     o.slipAmount=amount(b.slipAmount);
    }
    o.shippingUpdatedAt=new Date().toISOString();
    result={id:o.id,shipping:o.shipping,shippingUpdatedAt:o.shippingUpdatedAt,slipAmount:o.slipAmount??o.total};
   }else if((m=path.match(/^\/api\/admin\/orders\/([\w-]+)$/))&&method==='DELETE'){
    const o=find(after,'orders',m[1]);if(!o)fail('Enquiry not found',404);
    if(!deletableStatuses.includes(o.status))fail('Cancel this open order before deleting it, or complete delivery.',409);
    // Deleted orders must never contribute to analytics, even if an older
    // version left an anonymous sales-history record for the same reference.
    after.sales_history=after.sales_history.filter(x=>x.id!==(o.reference||o.id)&&x.id!==o.id);
    after.orders=after.orders.filter(x=>x.id!==o.id);
   }else if((m=path.match(/^\/api\/admin\/orders\/([\w-]+)$/))&&method==='PATCH'){
    const o=find(after,'orders',m[1]);if(!o)fail('Enquiry not found',404);
    if(!statusTransitions[o.status]?.includes(b.status))fail('Invalid status change',409);
    const previous=o.status,now=new Date().toISOString();
    if(b.restock!==undefined&&typeof b.restock!=='boolean')fail('Invalid restock selection');
    if(b.status==='confirmed'){
     const sale=stockSale(after,o.lines,true);
     // Match by product and exact option, not by position, in case legacy
     // order lines use a different ordering.
     for(const l of o.lines){const sold=sale.lines.find(x=>x.productId===l.productId&&(x.variantId||'')===(l.variantId||''));l.tracked=!!sold?.tracked}
     o.confirmedAt=now;
     if(!validTrackingToken(o.trackingToken))o.trackingToken=trackingToken();
    }
    // Packed/confirmed cancellations release reserved stock automatically.
    // A shipped cancellation or an actual return only restocks on explicit
    // admin confirmation that the items have physically come back saleable.
    const automaticallyRestock=b.status==='cancelled'&&['confirmed','packed'].includes(previous);
    const optionallyRestock=b.status==='returned'||(b.status==='cancelled'&&previous==='shipped');
    if((automaticallyRestock||(optionallyRestock&&b.restock===true))&&!o.inventoryRestoredAt){
     restoreOrderStock(after,o);o.inventoryRestoredAt=now;
    }
    if(['cancelled','returned'].includes(b.status)&&previous!=='pending'&&!validTrackingToken(o.trackingToken))o.trackingToken=trackingToken();
    if(b.status==='returned'&&previous==='delivered'&&!Number.isFinite(Date.parse(o.deliveredAt||'')))o.deliveredAt=[o.updatedAt,o.createdAt].find(v=>Number.isFinite(Date.parse(v||'')))||null;
    o.status=b.status;o.updatedAt=now;
    if(o.status==='packed')o.packedAt=now;
    if(o.status==='shipped')o.shippedAt=now;
    if(o.status==='delivered')o.deliveredAt=now;
    if(o.status==='cancelled')o.cancelledAt=now;
    if(o.status==='returned'){o.returnedAt=now;o.returnRestocked=!!o.inventoryRestoredAt}
    result={id:o.id,status:o.status,orderSection:orderSection(o),inventoryRestored:!!o.inventoryRestoredAt};
    // Once the last open enquiry is resolved, remove archived demo product rows and offers.
    if(['cancelled','delivered','returned'].includes(o.status)){
     const openIds=new Set(after.orders.filter(x=>openStatuses.includes(x.status)).flatMap(x=>x.lines.map(l=>l.productId)));
     const retired=new Set(after.products.filter(p=>isDemoProduct(p)&&!openIds.has(p.id)).map(p=>p.id));
     after.products=after.products.filter(p=>!retired.has(p.id));after.offers=after.offers.filter(o=>!retired.has(o.productId));
    }
   }else if((m=path.match(/^\/api\/admin\/products\/([\w-]+)\/trending$/))&&method==='PATCH'){
    const product=find(after,'products',m[1]);if(!product||isDemoProduct(product))fail('Product not found',404);
    if(typeof b.trending!=='boolean')fail('Invalid trending selection');
    product.trending=b.trending;result={id:product.id,trending:product.trending};
   }else if((m=path.match(/^\/api\/admin\/(products|categories|policies|banners|offers|reels)(?:\/([\w-]+))?$/))){
    const [,c,id]=m,current=id?find(after,c,id):null;if(id&&!current)fail('Item not found',404);
    if((method==='POST'&&!id)||(method==='PUT'&&id)){
     if(c==='products')validateProductImages(b);
     const item=validate(after,c,b,id);
     if(c==='products')await validateNewProductPhotos(db,item,current);
     if(c==='products'&&current){const open=after.orders.filter(o=>openStatuses.includes(o.status)).flatMap(o=>o.lines).filter(l=>l.productId===id);if(open.some(l=>l.variantId?!item.variants.some(v=>v.id===l.variantId):item.type!=='simple'))fail('Resolve open enquiries before removing their product options');}
     if(id)after[c][after[c].findIndex(x=>x.id===id)]=item;else after[c].push(item);
     if(c==='products')after.offers=after.offers.filter(o=>o.productId!==item.id||!o.variantId||item.variants.some(v=>v.id===o.variantId));
     result=item;
    }else if(method==='DELETE'&&id){
     if(c==='categories'&&id==='trending')fail('Trending Products is a fixed collection; you can hide it instead');
     if(c==='categories'&&after.products.some(p=>p.category===id))fail('Move products before deleting category');
     if(c==='products'&&after.orders.some(o=>openStatuses.includes(o.status)&&o.lines.some(l=>l.productId===id)))fail('Resolve open enquiries first or hide product');
     after[c]=after[c].filter(x=>x.id!==id);
     if(c==='products')after.offers=after.offers.filter(o=>o.productId!==id);
     if(c==='policies')for(const p of after.products)p.policyIds=p.policyIds.filter(v=>v!==id);
    }else fail('Method not allowed',405);
   }else fail('Unknown action',404);
  }
  await commit(db,state,after,version);
  return json(result);
 }catch(e){if(e.status)return json({error:e.message},e.status);if(/^(Required|Invalid|Select|Choose|Barcode|MRP|Variant|Duplicate|Add at least|Offer price|Quantity|Product unavailable|Not enough|Exact option|Max 99|Enter|Use a GPSTORE|Unknown section)/.test(e.message||''))return json({error:e.message},400);console.error('GPSTORE API error',e.name);return json({error:'Store service unavailable. Please try again.'},500)}
}
