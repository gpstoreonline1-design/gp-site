// Gross delivered sales, not cash receipts or net profit. Store accounting month is IST.
const validDate=value=>typeof value==='string'&&value.trim()&&Number.isFinite(Date.parse(value));
const rupeesToPaise=value=>{const n=Number(value);return Number.isFinite(n)&&n>=0?Math.round(n*100):0};
const quantity=lines=>(Array.isArray(lines)?lines:[]).reduce((n,line)=>{const q=Number(line.qty);return n+(Number.isSafeInteger(q)&&q>0?q:0)},0);
const orderAmount=o=>rupeesToPaise(o.slipAmount??o.total);
const dateOf=o=>[o.deliveredAt,o.updatedAt,o.createdAt].find(validDate)||null;
export function archiveDeliveredOrder(o){
 return {id:o.reference||o.id,deliveredAt:dateOf(o),units:quantity(o.lines),amountPaise:orderAmount(o)};
}
function monthInIndia(value){
 if(!validDate(value))return null;
 return new Date(Date.parse(value)+330*60000).toISOString().slice(0,7);
}
const empty=()=>({orders:0,units:0,revenuePaise:0});
export function makeAnalytics(orders=[],archive=[],now=new Date()){
 const current=monthInIndia(now.toISOString()),years={},active={pending:0,confirmed:0,shipped:0,revenuePaise:0};
 const ensure=year=>years[year]|| (years[year]={year,months:Array.from({length:12},(_,i)=>({month:i+1,...empty()})),...empty()});
 ensure(Number(current.slice(0,4)));
 let undated=0;
 // Existing order records are authoritative. Anonymous archives cover deleted orders.
 const seen=new Set();
 const delivered=[...orders.filter(o=>o.status==='delivered').map(archiveDeliveredOrder),...archive];
 for(const row of delivered){
  if(seen.has(row.id))continue;seen.add(row.id);
  const month=monthInIndia(row.deliveredAt);if(!month){undated++;continue}
  const year=Number(month.slice(0,4)),index=Number(month.slice(5))-1,y=ensure(year),m=y.months[index];
  const units=Number.isSafeInteger(row.units)&&row.units>=0?row.units:0;
  const revenuePaise=Number.isSafeInteger(row.amountPaise)&&row.amountPaise>=0?row.amountPaise:0;
  for(const bucket of [y,m]){bucket.orders++;bucket.units+=units;bucket.revenuePaise+=revenuePaise}
 }
 for(const o of orders)if(['pending','confirmed','shipped'].includes(o.status)){active[o.status]++;active.revenuePaise+=orderAmount(o)}
 return {currentYear:Number(current.slice(0,4)),currentMonth:Number(current.slice(5)),years:Object.values(years).sort((a,b)=>b.year-a.year),active,undated};
}
