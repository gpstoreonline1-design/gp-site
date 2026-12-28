// Net retained delivered sales, not cash receipts or business profit.
// Returned orders reverse the original delivery month's sales. Deleted and
// cancelled orders contribute nothing, including anonymous legacy archives.
const validDate=value=>typeof value==='string'&&value.trim()&&Number.isFinite(Date.parse(value));
const rupeesToPaise=value=>{const n=Number(value);return Number.isFinite(n)&&n>=0?Math.round(n*100):0};
const quantity=lines=>(Array.isArray(lines)?lines:[]).reduce((n,line)=>{const q=Number(line.qty);return n+(Number.isSafeInteger(q)&&q>0?q:0)},0);
const orderAmount=o=>rupeesToPaise(o.slipAmount??o.total);
const dateOf=o=>[o.deliveredAt,o.updatedAt,o.createdAt].find(validDate)||null;
function monthInIndia(value){
 if(!validDate(value))return null;
 return new Date(Date.parse(value)+330*60000).toISOString().slice(0,7);
}
const empty=()=>({orders:0,units:0,revenuePaise:0,returnedOrders:0,returnedUnits:0,returnedPaise:0});
export function makeAnalytics(orders=[],_legacyArchive=[],now=new Date()){
 const current=monthInIndia(now.toISOString()),years={},active={pending:0,confirmed:0,packed:0,shipped:0,revenuePaise:0};
 const ensure=year=>years[year]|| (years[year]={year,months:Array.from({length:12},(_,i)=>({month:i+1,...empty()})),...empty()});
 ensure(Number(current.slice(0,4)));
 let undated=0;
 const seen=new Set();
 for(const o of orders){
  const key=o.id||o.reference;
  if(seen.has(key))continue;seen.add(key);
  if(['pending','confirmed','packed','shipped'].includes(o.status)){
   active[o.status]++;active.revenuePaise+=orderAmount(o);
  }
  // A return before delivery was never recognized as revenue.
  const returned=o.status==='returned'&&validDate(o.deliveredAt);
  if(o.status!=='delivered'&&!returned)continue;
  const month=monthInIndia(returned?o.deliveredAt:dateOf(o));if(!month){undated++;continue}
  const year=Number(month.slice(0,4)),index=Number(month.slice(5))-1,y=ensure(year),m=y.months[index];
  for(const bucket of [y,m]){
   if(returned){bucket.returnedOrders++;bucket.returnedUnits+=quantity(o.lines);bucket.returnedPaise+=orderAmount(o)}
   else{bucket.orders++;bucket.units+=quantity(o.lines);bucket.revenuePaise+=orderAmount(o)}
  }
 }
 return {currentYear:Number(current.slice(0,4)),currentMonth:Number(current.slice(5)),years:Object.values(years).sort((a,b)=>b.year-a.year),active,undated};
}
