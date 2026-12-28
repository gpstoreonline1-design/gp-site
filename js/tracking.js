'use strict';
const linkData=new URLSearchParams(location.hash.slice(1));
const credential={id:linkData.get('id')||'',token:linkData.get('token')||''};
const valid=/^[-\w]{1,100}$/.test(credential.id)&&/^[a-f0-9]{64}$/.test(credential.token);
const statusLabels={confirmed:'Order confirmed',packed:'Order packed',shipped:'Order shipped',delivered:'Order delivered',cancelled:'Order cancelled',returned:'Order returned'};
const statusText={confirmed:'Your order has been confirmed by GPSTORE.',packed:'Your items have been packed and are awaiting shipment.',shipped:'Your order has been marked as shipped.',delivered:'Your order has been marked as delivered.',cancelled:'This order has been cancelled. Contact GPSTORE if you need help.',returned:'GPSTORE has marked your order as returned. Contact the store about any refund or replacement.'};
const steps=[['pending','Enquiry received','Your order request was saved.','cart'],['confirmed','Confirmed','GPSTORE confirmed your order.','check'],['packed','Packed','Your items have been packed.','box'],['shipped','Shipped','Your order has been dispatched.','truck'],['delivered','Delivered','Your order has been delivered.','check']];
const fmtDate=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(d)};
let loading=false,rendered='';
function showOrder(o){
 const stage=steps.findIndex(([key])=>key===o.status),closed=['cancelled','returned'].includes(o.status);
 const statusIcon=o.status==='returned'?'return':o.status==='cancelled'?'close':o.status==='shipped'?'truck':o.status==='delivered'?'check':'box';
 $('trackingReference').textContent=o.reference+' · '+fmtDate(o.createdAt);
 const timeline=closed?'':('<ol class="timeline">'+steps.map(([key,label,description,icon],i)=>{
  const reached=i<=stage, current=i===stage;
  return '<li class="'+(reached?'reached':'waiting')+(current?' current':'')+'"'+(current?' aria-current="step"':'')+'><div class="step-icon">'+svg(reached&&!current?'check':icon)+'</div><div><strong>'+label+'</strong><p>'+(reached?description:'Awaiting update')+'</p></div>'+(current?'<span class="current-label">Current</span>':'')+'</li>';
 }).join('')+'</ol>');
 $('trackingContent').innerHTML='<div class="tracking-grid"><section class="tracking-card status-card"><div class="status-hero '+(closed?o.status:'')+'"><div class="status-icon">'+svg(statusIcon)+'</div><div><span class="status-kicker">Current status</span><h2>'+esc(statusLabels[o.status]||o.status)+'</h2><p>'+esc(statusText[o.status]||'Contact GPSTORE for details.')+'</p></div></div>'+timeline+'<p class="updated-time">Status updated: '+esc(fmtDate(o.updatedAt))+' IST</p></section><section class="tracking-card items-card"><h2>Ordered items</h2><div class="item-list">'+o.lines.map(l=>'<article class="tracked-item"><div class="item-icon">'+svg('box')+'</div><div class="item-details"><h3>'+esc(l.name)+'</h3>'+(l.option?'<p>'+esc(l.option)+'</p>':'')+'<p>Qty '+esc(l.qty)+' × '+money(l.price)+'</p></div><strong class="item-price">'+money(l.subtotal)+'</strong></article>').join('')+'</div><dl class="tracking-totals"><div><dt>Items subtotal</dt><dd>'+money(o.total)+'</dd></div>'+(o.finalAmount!==null&&o.finalAmount!==undefined?'<div class="grand-total"><dt>Final amount</dt><dd>'+money(o.finalAmount)+'</dd></div>':'')+'</dl></section></div><div class="support-card"><div><h2>Need help with your order?</h2><p>Contact GPSTORE about '+esc(o.reference)+'.</p></div><a href="'+esc('https://wa.me/919400649499?text='+encodeURIComponent('Hello GPSTORE, I need help with order '+o.reference+'.'))+'" target="_blank" rel="noopener noreferrer">Contact store</a></div>';
 $('trackingContent').hidden=false;
}
async function refreshTracking(){
 if(loading||!valid)return;
 loading=true;$('trackingRefresh').disabled=true;
 try{
  const response=await fetch('/api/tracking/open',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify(credential)});
  let o;try{o=await response.json()}catch{throw Error('Unable to load order status. Try refreshing.')}
  if(!response.ok){
   if(response.status===404){$('trackingContent').hidden=true;$('trackingContent').innerHTML='';$('trackingReference').textContent='GP Store order tracking';rendered=''}
   throw Error(o.error||'Unable to load order status.');
  }
  const snapshot=JSON.stringify(o);
  if(snapshot!==rendered){showOrder(o);rendered=snapshot}
  $('trackingMessage').textContent='';$('trackingMessage').hidden=true;
 }catch(e){
  $('trackingMessage').textContent=(rendered?'Could not refresh. Showing the last loaded status. ': '')+e.message;$('trackingMessage').hidden=false;
 }finally{loading=false;$('trackingRefresh').disabled=false}
}
$('trackingRefresh').onclick=refreshTracking;
if(valid){
 $('trackingRefresh').hidden=false;refreshTracking();
 setInterval(()=>{if(!document.hidden)refreshTracking()},30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshTracking()});
 window.addEventListener('pageshow',e=>{if(e.persisted)refreshTracking()});
}else{$('trackingMessage').textContent='Open the private tracking link shared by GPSTORE to view your order.'}
