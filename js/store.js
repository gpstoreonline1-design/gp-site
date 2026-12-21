'use strict';
const page=document.body.dataset.page, params=new URLSearchParams(location.search||location.hash.split('?')[1]||'');
let state={categories:[],products:[],policies:[],banners:[],offers:[]},bag=[],selection=null;
try{const x=JSON.parse(localStorage.getItem('gpstore-bag-v2')||'[]');if(Array.isArray(x))bag=x.filter(l=>l&&typeof l.productId==='string'&&typeof l.variantId==='string'&&Number.isInteger(l.qty)&&l.qty>0&&l.qty<=99)}catch{}
const findProduct=id=>state.products.find(p=>p.id===id);
const isTrending=p=>p.trending===true||(p.trending==null&&p.category==='trending');
const inCategory=(p,id)=>!id||(id==='trending'?isTrending(p):p.category===id);
const catUrl=id=>'category.html?category='+encodeURIComponent(id),productUrl=id=>'product.html?item='+encodeURIComponent(id);
const firstImage=p=>imageUrl(p.images?.[0]),minimum=p=>p.type==='simple'?p.price:Math.min(...(p.variants.some(v=>available(p,v))?p.variants.filter(v=>available(p,v)):p.variants).map(v=>v.price),Infinity);
function available(p,v){return p?.availability==='in_stock'&&(p.type==='simple'||v?.availability==='in_stock')&&(!p.trackStock||(v||p).stock>0)}
const qtyMax=(p,v)=>p.trackStock?Math.min(99,(v||p).stock):99;
function persist(){try{localStorage.setItem('gpstore-bag-v2',JSON.stringify(bag))}catch{}$('count').textContent=bag.reduce((n,l)=>n+l.qty,0)}
const legal={'About us':'GPSTORE brings together gadgets, trending finds, educational toys and gifts.','Contact':'Contact GPSTORE on WhatsApp at +91 94006 49499.','Terms & Conditions':'Submitting an enquiry does not finalize a purchase. GPSTORE will confirm availability, delivery fees and the final order details directly.','Privacy Policy':'We store the delivery details you submit so GPSTORE can handle your enquiry. Continuing to WhatsApp shares the order details with GPSTORE through WhatsApp. Contact us to request correction or deletion of your information.','Shipping & Returns':'Shipping fees, delivery time and return conditions are confirmed by GPSTORE before you finalize your order.'};
$('siteHeader').innerHTML='<a class="brand" href="index.html" aria-label="GPSTORE home"><img src="'+esc(imageUrl('assets/mark.png'))+'" alt="GP"><span>store</span></a><div class="tools"><a class="offer-nav" href="offers.html">Offers</a><a class="tool-link" href="catalog.html?search=1" aria-label="Search">'+svg('search')+'</a><a class="tool-link bag-tool" href="cart.html" aria-label="Shopping bag">'+svg('cart')+'<span id="count">0</span></a></div>';
$('siteFooter').innerHTML='<div><img src="'+esc(imageUrl('assets/mark.png'))+'" alt="GP"><h2>Good finds live here.</h2><p>Gadgets, play and thoughtful little gifts.</p></div><div class="footer-links">'+Object.keys(legal).map(k=>'<button data-info="'+esc(k)+'">'+esc(k)+'</button>').join('')+'<button id="installApp" type="button" hidden>Install app</button></div><small>© 2026 GPSTORE. All rights reserved.</small><div class="footer-sponsor"><span>Sponsored by</span><a href="https://quartzwebsolutions.com" target="_blank" rel="noopener noreferrer"><img src="'+esc(imageUrl('assets/quartz-sponsor-logo.png'))+'" alt="Quartz Web Solutions logo"><span>Quartz Web Solutions</span></a></div>';
persist();
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.close)$(b.dataset.close).close();if(b.dataset.info){$('infoContent').innerHTML='<h2>'+esc(b.dataset.info)+'</h2><p>'+esc(legal[b.dataset.info])+'</p>';$('info').showModal()}});
let toastTimer;function toast(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',1800)}
function categories(){
 const container=$('categories');if(!container)return;container.setAttribute('aria-busy','false');
 container.innerHTML=state.categories.map(c=>'<a class="category" href="'+catUrl(c.id)+'">'+(c.image?'<img class="category-image" src="'+esc(imageUrl(c.image))+'" alt="" loading="lazy">':'<span class="category-image category-placeholder" aria-hidden="true">'+svg('box')+'</span>')+'<span class="category-label"><span>'+esc(c.name)+'</span><span class="category-arrow">↗</span></span></a>').join('')||'<p>No categories available.</p>';
 // A removed or invalid photo falls back to a neutral illustration, not a broken image.
 container.querySelectorAll('img.category-image').forEach(image=>{function fallback(){const placeholder=document.createElement('span');placeholder.className='category-image category-placeholder';placeholder.setAttribute('aria-hidden','true');placeholder.innerHTML=svg('box');image.replaceWith(placeholder)}image.addEventListener('error',fallback,{once:true});if(image.complete&&!image.naturalWidth)fallback()});
}
function slider(){
 const slides=state.banners.filter(b=>!((b.id==='opening'&&b.image==='assets/banner-opening.webp'&&b.alt==='Online ordering coming soon'&&!b.link)||(b.id==='progress'&&b.image==='assets/banner-progress.webp'&&b.alt==='Work in progress'&&!b.link))),s=$('slider'),dots=$('dots'),n=slides.length;
 const promotion=$('promoBanners');promotion.hidden=!n;
 if(!n)return;
 const repeat=n>1?5:1,center=n>1?2*n:0;
 s.classList.toggle('single-banner',n===1);
 s.setAttribute('tabindex','0');s.setAttribute('aria-label','Sliding store banners');
 s.innerHTML=Array.from({length:repeat*n},(_,i)=>{const b=slides[i%n];return '<div class="banner-slide">'+(b.link?'<a href="'+esc(b.link)+'">':'')+'<img src="'+esc(imageUrl(b.image))+'" alt="'+esc(b.alt)+'" '+(i>=center&&i<center+3?'fetchpriority="high"':'loading="lazy"')+'>'+(b.link?'</a>':'')+'</div>'}).join('');
 dots.innerHTML=slides.map((_,i)=>'<button aria-label="Banner '+(i+1)+'" data-slide="'+i+'" type="button"></button>').join('');
 dots.hidden=n===1;
 const buttons=[...dots.children],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let active=0,settleTimer,position=center;
 const step=()=>s.children.length>1?s.children[1].offsetLeft-s.children[0].offsetLeft:s.clientWidth;
 const mod=i=>((i%n)+n)%n;
 function sync(i){active=mod(i);buttons.forEach((b,j)=>{b.classList.toggle('active',active===j);b.setAttribute('aria-current',active===j?'true':'false')})}
 function jump(i){position=i;s.scrollLeft=step()*i;sync(i)}
 function go(i){if(n===1)return;position=i;s.scrollTo({left:step()*i,behavior:reduced?'auto':'smooth'});sync(i)}
 function snapBack(){const i=Math.round(s.scrollLeft/Math.max(1,step()));position=i;sync(i);if(n>1&&(i<center||i>=center+n))jump(center+mod(i))}
 s.addEventListener('scroll',()=>{const i=Math.round(s.scrollLeft/Math.max(1,step()));sync(i);clearTimeout(settleTimer);settleTimer=setTimeout(snapBack,160)},{passive:true});
 dots.onclick=e=>{const b=e.target.closest('[data-slide]');if(b)go(center+Number(b.dataset.slide))};
 s.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(position+(e.key==='ArrowRight'?1:-1))}});
 jump(center);requestAnimationFrame(()=>jump(center));
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(()=>jump(center+active));observer.observe(s)}
}

function offered(p){return p.type==='simple'?p.price<p.regularPrice:p.variants.some(v=>v.price<v.regularPrice)}
function productAvailability(p){return p.type==='simple'?available(p,null):p.variants.some(v=>available(p,v))}
function catOptions(){return '<option value="">All categories</option>'+state.categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')}
function sortRows(rows,sort){return sort==='featured'?rows:rows.sort((a,b)=>{const x=minimum(a),y=minimum(b);return !Number.isFinite(x)?Number.isFinite(y)?1:0:!Number.isFinite(y)?-1:(sort==='low'?1:-1)*(x-y)})}
function renderOffers(){const q=$('offerSearch'),cat=$('offerCat'),sort=$('offerSort');cat.innerHTML=catOptions();function draw(){productCards(sortRows(state.products.filter(p=>offered(p)&&productAvailability(p)&&inCategory(p,cat.value)&&searchMatch(p,q.value.toLowerCase().trim())),sort.value))}q.oninput=cat.onchange=sort.onchange=draw;draw();$('offerControls').hidden=false}

function emptyItems(message='No available items'){return '<div class="empty-items" role="status">'+svg('box')+'<h2>'+esc(message)+'</h2><p>'+esc(message==='No available items'?'Check back soon for new items.':'Try changing your search or filters.')+'</p><a class="secondary" href="catalog.html">Browse all categories</a></div>'}
function productCards(rows,emptyMessage='No available items'){$('products').innerHTML=rows.map(p=>{const price=minimum(p),av=productAvailability(p),offer=offered(p),original=p.type==='simple'?p.regularPrice:0;return '<article class="product">'+(offer?'<span class="offer-badge">Offer</span>':'')+'<a class="product-image" href="'+productUrl(p.id)+'"><img src="'+esc(firstImage(p))+'" alt="'+esc(p.name)+'" loading="lazy"></a><a class="product-name" href="'+productUrl(p.id)+'"><h3>'+esc(p.name)+'</h3></a><p>'+esc(state.categories.find(c=>c.id===p.category)?.name||'')+'</p><div class="product-bottom"><span class="price">'+(Number.isFinite(price)?(p.type==='simple'?'':'From ')+money(price):'Unavailable')+(offer&&original>price?'<s>'+money(original)+'</s>':'')+'</span><a class="add" aria-label="View '+esc(p.name)+'" href="'+productUrl(p.id)+'">'+(av?'+':'↗')+'</a></div>'+(!av?'<p class="stock-note">Out of stock</p>':'')+'</article>'}).join('')||emptyItems(emptyMessage)}
function searchMatch(p,q){return [p.name,p.description,p.keywords,p.subcategory,p.barcode,state.categories.find(c=>c.id===p.category)?.name,isTrending(p)?'Trending Products':'',p.price,...p.variants.flatMap(v=>[v.color,v.value,v.price])].join(' ').toLowerCase().includes(q)}
function renderCatalog(){
 categories();
 const q=$('search'),sort=$('catalogSort'),more=$('catalogMore'),cat=$('catalogCategory'),sub=$('catalogSub'),stock=$('catalogStock');
 const selected=state.categories.find(c=>c.id===(params.get('category')||params.get('cat'))||c.name.toLowerCase()===(params.get('category')||'').toLowerCase());
 cat.innerHTML=catOptions();cat.value=selected?.id||'';q.value=params.get('q')||params.get('searchText')||'';
 let limit=20;
 function subs(){const val=sub.value;sub.innerHTML='<option value="">All subcategories</option>'+[...new Set(state.products.filter(p=>inCategory(p,cat.value)).map(p=>p.subcategory).filter(Boolean))].sort().map(v=>'<option>'+esc(v)+'</option>').join('');sub.value=[...sub.options].some(o=>o.value===val)?val:'';sub.hidden=sub.options.length===1}
 function draw(reset=false){if(reset)limit=20;const val=q.value.trim().toLowerCase();const rows=sortRows(state.products.filter(p=>inCategory(p,cat.value)&&(!sub.value||p.subcategory===sub.value)&&(!val||searchMatch(p,val))&&(!stock.value||(stock.value==='offer'?offered(p)&&productAvailability(p):productAvailability(p)))),sort.value);
 $('categories').hidden=false; $('catalogTitle').textContent=val?'Search results':state.categories.find(c=>c.id===cat.value)?.name||'All products.';$('searchResults').hidden=false;$('catalogCount').textContent=rows.length+' product'+(rows.length===1?'':'s'); productCards(rows.slice(0,limit),(val||sub.value||stock.value==='offer')?'No matching items':'No available items');more.hidden=rows.length<=limit}
 $('searchForm').onsubmit=e=>{e.preventDefault();draw(true)};q.oninput=()=>draw(true);sort.onchange=sub.onchange=stock.onchange=()=>draw(true);cat.onchange=()=>{subs();draw(true)};more.onclick=()=>{limit+=20;draw()};subs();if(params.has('search'))q.focus();draw()
}
function renderCategory(){
 const c=state.categories.find(c=>c.id===params.get('category'));
 if(!c){$('heading').textContent='Category not found';$('categoryFilters').hidden=true;$('sort').hidden=true;$('products').innerHTML=emptyItems('Category not found');$('more').hidden=true;return}
 document.title=c.name+' — GPSTORE';$('heading').textContent=c.name;
 const rows=state.products.filter(p=>inCategory(p,c.id)),subs=[...new Set(rows.map(p=>p.subcategory).filter(Boolean))];
 $('subfilter').innerHTML='<option value="">All subcategories</option>'+subs.map(v=>'<option>'+esc(v)+'</option>').join('');
 $('subfilter').hidden=!subs.length;let limit=20;
 function show(reset=false){
  if(reset)limit=20;
  const query=$('filter').value.toLowerCase().trim(),sub=$('subfilter').value,stock=$('categoryStock').value;
  const list=sortRows(rows.filter(p=>searchMatch(p,query)&&(!sub||p.subcategory===sub)&&(!stock||(stock==='offer'?offered(p)&&productAvailability(p):productAvailability(p)))),$('sort').value);
  const noAvailable=!rows.some(productAvailability);
  productCards(list.slice(0,limit),noAvailable||(!query&&!sub&&stock!=='offer')?'No available items':'No matching items');
  $('more').hidden=list.length<=limit;
 }
 for(const n of ['sort','filter','subfilter','categoryStock'])$(n).oninput=()=>show(true);
 $('more').onclick=()=>{limit+=20;show()};show();
}
function addBag(p,v,qty){const key=v?.id||'',line=bag.find(l=>l.productId===p.id&&l.variantId===key);if(!available(p,v)||qty<1||qty+(line?.qty||0)>qtyMax(p,v)){toast('Requested quantity is unavailable');return false}if(line)line.qty+=qty;else bag.push({productId:p.id,variantId:key,qty});persist();toast('Added to bag');return true}
function detail(){const p=findProduct(params.get('item'));if(!p){$('productContent').innerHTML='<h1>Product not found.</h1><a class="primary" href="catalog.html">Browse categories</a>';return}
document.title=p.name+' — GPSTORE';const c=state.categories.find(c=>c.id===p.category),policies=state.policies.filter(t=>p.policyIds.includes(t.id));let selected=null,color=selection?.color||'',value=selection?.value||'',photo=selection?.photo||0,qty=selection?.qty||1;
$('productContent').innerHTML='<a class="back-link" href="'+catUrl(p.category)+'">← '+esc(c?.name||'Category')+'</a><div class="detail-layout"><div><div class="detail-photo"><img id="detailImage" alt="'+esc(p.name)+'"></div><div id="thumbs" class="thumbs"></div></div><div class="detail-copy"><p class="detail-category">'+esc(c?.name||'')+'</p><h1>'+esc(p.name)+'</h1><div id="detailPrice" class="detail-price"></div><p class="detail-description">'+esc(p.description)+'</p><div id="options"></div><p id="availability" class="stock-status"></p><label class="quantity-label" for="qty">Quantity</label><div class="quantity-control"><button id="minus">−</button><input id="qty" type="number" min="1" max="99" value="1" aria-label="Quantity"><button id="plus">+</button></div><div class="order-actions"><button class="primary" id="orderNow">Buy now</button><button class="secondary" id="addQty">Add to bag</button></div><section class="delivery-section" aria-labelledby="deliveryTitle"><h2 id="deliveryTitle">How your order reaches you</h2><img src="'+esc(imageUrl('assets/delivery.svg'))+'" width="340" height="90" alt="Order placed, packed and shipped, delivered"></section></div></div>'+(policies.length?'<section class="product-policy-section"><h2>Product policies</h2><div class="policy-grid">'+policies.map(t=>'<article>'+svg(t.icon)+'<span>'+esc(t.text)+'</span></article>').join('')+'</div></section>':'')+(p.youtubeId?'<section class="video-section"><h2>What is It</h2><div class="product-video"><iframe title="Product video" loading="lazy" src="https://www.youtube-nocookie.com/embed/'+esc(p.youtubeId)+'" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div></section>':'');
function options(){let html='';if(p.type==='color_option'){const colors=[...new Set(p.variants.map(v=>v.color))];html+='<p class="option-label">Colour</p><div class="option-buttons">'+colors.map(v=>'<button class="option '+(v===color?'active':'')+'" data-color="'+esc(v)+'">'+esc(v)+'</button>').join('')+'</div>'}
if(p.type!=='simple'){const values=p.variants.filter(v=>p.type==='option'||v.color===color);html+='<p class="option-label">'+esc(p.optionTitle)+'</p><div class="option-buttons">'+values.map(v=>'<button class="option '+(v.value===value?'active':'')+'" data-value="'+esc(v.value)+'" '+(!available(p,v)?'disabled':'')+'>'+esc(v.value)+'</button>').join('')+'</div>'}
$('options').innerHTML=html}
function refresh(){selected=p.type==='simple'?null:p.variants.find(v=>v.value===value&&(p.type==='option'||v.color===color))||null;const chosen=selected||p,valid=available(p,selected);const price=selected?.price??(p.type==='simple'?p.price:minimum(p)),mrp=Math.max(selected?.mrp??p.mrp,selected?.regularPrice??p.regularPrice??0);$('detailPrice').innerHTML=Number.isFinite(price)?money(price)+(mrp>price?'<s>'+money(mrp)+'</s>':''):'Unavailable';$('availability').textContent=p.type!=='simple'&&!selected?'Select an available option':valid?'In stock'+(p.trackStock?' · '+chosen.stock+' available':''):'Out of stock';$('orderNow').disabled=$('addQty').disabled=!valid;const photos=selected?.image?[selected.image,...p.images.filter(x=>x!==selected.image)]:p.images;const images=photos.length?photos:[firstImage(p)];photo=Math.min(photo,images.length-1);$('detailImage').src=imageUrl(images[photo]);$('thumbs').innerHTML=images.map((src,i)=>'<button data-photo="'+i+'" class="'+(i===photo?'active':'')+'"><img src="'+esc(imageUrl(src))+'" alt="Product image '+(i+1)+'"></button>').join('');const max=valid?qtyMax(p,selected):1;qty=Math.min(max,Math.max(1,qty));$('qty').value=qty;$('qty').max=max;selection={color,value,photo,qty};options()}
if(p.type==='color_option'&&!p.variants.some(v=>v.color===color))color=p.variants.find(v=>available(p,v))?.color||p.variants[0]?.color||'';if(p.type!=='simple'&&!p.variants.some(v=>v.value===value&&(p.type==='option'||v.color===color)&&available(p,v)))value=p.variants.find(v=>(p.type==='option'||v.color===color)&&available(p,v))?.value||'';
$('options').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.color!==undefined){color=b.dataset.color;value=p.variants.find(v=>v.color===color&&available(p,v))?.value||''}if(b.dataset.value!==undefined)value=b.dataset.value;qty=1;photo=0;refresh()};$('thumbs').onclick=e=>{const b=e.target.closest('[data-photo]');if(b){photo=+b.dataset.photo;refresh()}};$('minus').onclick=()=>{qty--;refresh()};$('plus').onclick=()=>{qty++;refresh()};$('qty').onchange=()=>{qty=parseInt($('qty').value)||1;refresh()};$('addQty').onclick=()=>addBag(p,selected,qty);$('orderNow').onclick=()=>{location.href='order.html?item='+encodeURIComponent(p.id)+'&variant='+encodeURIComponent(selected?.id||'')+'&qty='+qty};refresh()}
function lookup(l){const p=findProduct(l.productId),v=p?.variants.find(v=>v.id===l.variantId);return {p,v,valid:available(p,v)&&l.qty<=qtyMax(p,v),price:v?.price??p?.price??0}}
function cart(){const root=$('cartContent');function render(){if(!bag.length){root.innerHTML='<p>Your bag is empty.</p><a class="primary" href="catalog.html">Shop now</a>';return}let total=0,invalid=false;root.innerHTML=bag.map((l,i)=>{const {p,v,valid,price}=lookup(l);if(!valid)invalid=true;total+=price*l.qty;return '<div class="cart-row"><div class="bag-product"><img src="'+esc(imageUrl(v?.image||p?.images?.[0]))+'" alt=""><div><a href="'+productUrl(l.productId)+'"><strong>'+esc(p?.name||'Unavailable item')+'</strong></a><p>'+esc(v?[v.color,v.value].filter(Boolean).join(' / '):'')+'</p><strong>'+money(price*l.qty)+'</strong>'+(!valid?'<p>Quantity unavailable — adjust or remove.</p>':'')+'</div></div><div><button data-dec="'+i+'">−</button> '+l.qty+' <button data-inc="'+i+'">+</button><button data-remove="'+i+'">Remove</button></div></div>'}).join('')+'<h2>Subtotal '+money(total)+'</h2>'+(invalid?'<p>Update unavailable items to continue.</p>':'<a class="primary" href="order.html?cart=1">Checkout</a>')}
root.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.remove!==undefined)bag.splice(+d.remove,1);if(d.dec!==undefined){const l=bag[+d.dec];if(--l.qty<=0)bag.splice(+d.dec,1)}if(d.inc!==undefined){const l=bag[+d.inc],{p,v}=lookup(l);if(p&&l.qty<qtyMax(p,v))l.qty++}persist();render()};render()}
function order(){let lines=params.get('cart')==='1'?bag.map(x=>({...x})):[{productId:params.get('item'),variantId:params.get('variant')||'',qty:Math.min(99,Math.max(1,parseInt(params.get('qty'))||1))}];const root=$('orderContent');if(!lines.length||lines.some(l=>!lookup(l).valid)){root.innerHTML='<h1>Item or quantity unavailable.</h1><a class="primary" href="cart.html">Go to bag</a>';return}let total=0;root.innerHTML='<a class="back-link" href="catalog.html">← Continue shopping</a><h1>Order details.</h1><div class="checkout-layout"><div class="order-summary"><h2>Your order</h2>'+lines.map(l=>{const {p,v,price}=lookup(l);total+=price*l.qty;return '<div class="summary-item"><img class="order-img" src="'+esc(imageUrl(v?.image||p.images[0]))+'" alt=""><div><strong>'+esc(p.name)+'</strong><p>'+esc(v?[v.color,v.value].filter(Boolean).join(' / '):'')+' · Qty '+l.qty+'</p><strong>'+money(price*l.qty)+'</strong></div></div>'}).join('')+'<div class="summary-total"><strong>Subtotal</strong><strong>'+money(total)+'</strong></div></div><form id="orderForm" class="order-form"><h2>Delivery information</h2><label>Full name<input name="name" required autocomplete="name" maxlength="120"></label><label>Phone<input name="phone" required type="tel" autocomplete="tel" maxlength="20" placeholder="+91"></label><label>Delivery address<textarea name="address" required rows="3" maxlength="500" autocomplete="street-address"></textarea></label><label>Town / city<input name="city" required autocomplete="address-level2" maxlength="100"></label><label>State<input name="state" required autocomplete="address-level1" maxlength="100"></label><label>PIN code<input name="pin" required pattern="[0-9]{6}" inputmode="numeric" autocomplete="postal-code"></label><label>Order note (optional)<textarea name="note" rows="2" maxlength="300"></textarea></label><p class="order-disclosure">Your enquiry will be saved and WhatsApp will open. Send the prepared message to GPSTORE to confirm availability and shipping charges.</p><button class="primary" type="submit">Place order</button><p id="orderError" role="status"></p></form></div>'; let requestId=crypto.randomUUID(),lastSubmitted='';$('orderForm').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;try{const payload=JSON.stringify(Object.fromEntries(new FormData(f)));if(lastSubmitted&&payload!==lastSubmitted)requestId=crypto.randomUUID();lastSubmitted=payload;const r=await api('/api/orders','POST',{...Object.fromEntries(new FormData(f)),lines,expectedTotal:Math.round(total*100)/100,requestId});if(params.get('cart')==='1'){bag=[];persist()}root.innerHTML='<div class="confirmation"><h1>Order enquiry saved.</h1><p>Reference: <strong>'+esc(r.reference)+'</strong></p><p>Subtotal: '+money(r.total)+'</p><p>Send your enquiry on WhatsApp to complete the request.</p><a class="primary" href="'+esc(r.whatsappUrl)+'">Open WhatsApp</a><p><a href="catalog.html">Continue shopping</a></p></div>';location.assign(r.whatsappUrl)}catch(e){if($('orderError'))$('orderError').textContent=e.message;b.disabled=false}}}
async function main(){
 try{
  state=await api('/api/store');
  if(page==='home'){slider();categories();const offers=state.products.filter(p=>offered(p)&&productAvailability(p));if(offers.length){$('homeOffers').hidden=false;productCards(offers.slice(0,8))}}
  if(page==='catalog')renderCatalog();
  if(page==='category'){renderCategory();$('categoryReady').hidden=false}
  if(page==='product')detail();if(page==='cart')cart();if(page==='order')order();if(page==='offers')renderOffers();
 }catch(e){
  const container=$('categories');if(container){container.replaceChildren();container.setAttribute('aria-busy','false')}
  $('loadError').hidden=false;$('loadError').textContent='Unable to load store. '+e.message;
 }finally{
  if(page==='category'){$('categoryLoading').hidden=true;$('categoryPage').setAttribute('aria-busy','false')}
 }
}
main();
if(['product','cart'].includes(page)){let polling=false;async function refreshStock(){if(document.hidden||polling)return;polling=true;try{const latest=await api('/api/store');const key=page==='product'?params.get('item'):null;const old=key?state.products.find(p=>p.id===key):state.products;const fresh=key?latest.products.find(p=>p.id===key):latest.products;const changed=JSON.stringify(old)!==JSON.stringify(fresh)||(key&&JSON.stringify(state.policies)!==JSON.stringify(latest.policies));state=latest;if(changed){if(page==='product')detail();else cart()}}catch{}finally{polling=false}}setInterval(refreshStock,15000);document.addEventListener('visibilitychange',refreshStock)}


// Install only from a real browser prompt, and register only on public pages.
let installPrompt=null;
const installApp=$('installApp');
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();installPrompt=event;if(installApp)installApp.hidden=false;
});
if(installApp)installApp.addEventListener('click',async()=>{
 const prompt=installPrompt;if(!prompt)return;
 installPrompt=null;installApp.hidden=true;
 try{await prompt.prompt();await prompt.userChoice}catch{}
});
window.addEventListener('appinstalled',()=>{installPrompt=null;if(installApp)installApp.hidden=true});
if('serviceWorker' in navigator){
 const register=()=>navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{});
 if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true});
}
