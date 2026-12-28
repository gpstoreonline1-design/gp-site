'use strict';
let analyticsYear=null,analyticsRequest=0;
const analyticsMonthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const analyticsNumber=n=>Number(n||0).toLocaleString('en-IN');
const analyticsCurrency=paise=>money(paise/100);
const analyticsDeduction=paise=>(paise?'−':'')+analyticsCurrency(paise);
function analyticsChart(months,key,format,title,colour){
 const raw=Math.max(0,...months.map(m=>m[key])),perTick=Math.max(key==='revenuePaise'?100:1,raw/4),magnitude=10**Math.floor(Math.log10(perTick)),step=([1,2,5,10].find(n=>n*magnitude>=perTick)||10)*magnitude,max=step*4,ticks=[1,.75,.5,.25,0];
 const bars=months.map((m,i)=>{
  const value=m[key],height=value/max*100;
  return '<div class="analytics-bar-col"><div class="analytics-bar-track"><div class="analytics-bar '+colour+'" style="height:'+height+'%" title="'+esc(analyticsMonthNames[i]+': '+format(value))+'" aria-label="'+esc(analyticsMonthNames[i]+': '+format(value))+'"></div></div><span>'+analyticsMonthNames[i]+'</span></div>';
 }).join('');
 return '<section class="analytics-panel"><h2>'+esc(title)+'</h2><div class="analytics-chart-scroll" tabindex="0" aria-label="'+esc(title)+' — scroll to view all months"><div class="analytics-chart"><div class="analytics-axis">'+ticks.map(t=>'<span>'+esc(format(Math.round(max*t)))+'</span>').join('')+'</div><div class="analytics-chart-plot">'+bars+'</div></div></div></section>';
}
async function salesAnalytics(){
 const token=++analyticsRequest,root=$('view');
 root.innerHTML=head('Sales analytics',button('Refresh','refresh-analytics'))+'<p class="mini" role="status">Loading sales data…</p>';
 try{
  const a=await api('/api/admin/analytics');
  if(token!==analyticsRequest||view!=='analytics')return;
  if(!a.years.some(y=>y.year===analyticsYear))analyticsYear=a.currentYear;
  function draw(){
   const y=a.years.find(x=>x.year===analyticsYear);
   const avg=y.orders?Math.round(y.revenuePaise/y.orders):0;
   const cards=[['Net sales',analyticsCurrency(y.revenuePaise)],['Items sold',analyticsNumber(y.units)],['Delivered orders',analyticsNumber(y.orders)],['Avg. order value',analyticsCurrency(avg)],['Returned orders',analyticsNumber(y.returnedOrders)],['Returned sales removed',analyticsDeduction(y.returnedPaise)]];
   root.innerHTML=head('Sales analytics',button('Refresh','refresh-analytics'))+
    '<div class="analytics-intro"><p>Retained delivered sales · Indian Standard Time</p><label>Year<select id="analyticsYear">'+a.years.map(x=>'<option value="'+x.year+'"'+(x.year===analyticsYear?' selected':'')+'>'+x.year+'</option>').join('')+'</select></label></div>'+
    '<div class="analytics-kpis">'+cards.map(([k,v])=>'<div class="analytics-kpi"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div>'+
    '<p class="analytics-note">Net sales include only retained delivered orders, using the final saved slip amount (or original order total). Returns reverse sales in the original delivery month; cancelled and deleted orders are excluded. Returned sales removed is informational — do not subtract it again. These are sales, not verified payments or profit.</p>'+
    (y.orders?'':'<p class="analytics-empty">No retained delivered sales recorded for '+y.year+'. Mark an order as delivered to include it here.</p>')+
    '<div class="analytics-charts">'+analyticsChart(y.months,'revenuePaise',analyticsCurrency,'Monthly net sales','red')+analyticsChart(y.months,'units',analyticsNumber,'Monthly items sold','dark')+'</div>'+
    '<section class="analytics-panel"><h2>Monthly breakdown</h2><div class="analytics-table-scroll"><table class="analytics-table"><thead><tr><th scope="col">Month</th><th scope="col">Orders</th><th scope="col">Items sold</th><th scope="col">Returned orders</th><th scope="col">Returned sales removed</th><th scope="col">Net sales</th></tr></thead><tbody>'+y.months.map((m,i)=>'<tr><th scope="row">'+analyticsMonthNames[i]+'</th><td>'+analyticsNumber(m.orders)+'</td><td>'+analyticsNumber(m.units)+'</td><td>'+analyticsNumber(m.returnedOrders)+'</td><td>'+analyticsDeduction(m.returnedPaise)+'</td><td>'+analyticsCurrency(m.revenuePaise)+'</td></tr>').join('')+'</tbody><tfoot><tr><th scope="row">Total</th><td>'+analyticsNumber(y.orders)+'</td><td>'+analyticsNumber(y.units)+'</td><td>'+analyticsNumber(y.returnedOrders)+'</td><td>'+analyticsDeduction(y.returnedPaise)+'</td><td>'+analyticsCurrency(y.revenuePaise)+'</td></tr></tfoot></table></div></section>'+
    '<section class="analytics-panel"><h2>Open enquiries &amp; orders</h2><p class="mini">All dates · Not included in net sales</p><div class="analytics-kpis">'+[['New enquiries',analyticsNumber(a.active.pending)],['Confirmed',analyticsNumber(a.active.confirmed)],['Packed',analyticsNumber(a.active.packed)],['Shipped',analyticsNumber(a.active.shipped)],['Open enquiry/order value',analyticsCurrency(a.active.revenuePaise)]].map(([k,v])=>'<div class="analytics-kpi"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div></section>'+
    (a.undated?'<p class="mini">'+analyticsNumber(a.undated)+' delivered record(s) lacked a usable date and could not be assigned to a month.</p>':'');
   $('analyticsYear').onchange=e=>{analyticsYear=Number(e.target.value);draw()};
  }
  draw();
 }catch(e){if(token===analyticsRequest&&view==='analytics')root.innerHTML=head('Sales analytics',button('Refresh','refresh-analytics'))+'<p role="alert">'+esc(e.message)+'</p>'}
}
