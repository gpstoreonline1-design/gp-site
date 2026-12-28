'use strict';
const page=document.body.dataset.page, params=new URLSearchParams(location.search||location.hash.split('?')[1]||'');
// Deter ordinary image saves on the storefront, including the delivery
// illustration. Keep scrolling, taps, links and normal text/form selection.
const protectedArt='img,.detail-gallery,.delivery-section,.product-image,.category-media,.banner-slide,.reel-visual,.public-review-photo';
for(const eventName of ['contextmenu','dragstart','selectstart'])document.addEventListener(eventName,event=>{if(event.target?.closest?.(protectedArt))event.preventDefault()},true);

let state={categories:[],products:[],policies:[],banners:[],offers:[],reels:[]},bag=[],selection=null;
try{const x=JSON.parse(localStorage.getItem('gpstore-bag-v2')||'[]');if(Array.isArray(x))bag=x.filter(l=>l&&typeof l.productId==='string'&&typeof l.variantId==='string'&&Number.isInteger(l.qty)&&l.qty>0&&l.qty<=99)}catch{}
const findProduct=id=>state.products.find(p=>p.id===id);
const isTrending=p=>p.trending===true||(p.trending==null&&p.category==='trending');
const inCategory=(p,id)=>!id||(id==='trending'?isTrending(p):p.category===id);
const catUrl=id=>'category.html?category='+encodeURIComponent(id),productUrl=id=>'product.html?item='+encodeURIComponent(id);
const firstImage=p=>imageUrl(p.images?.[0]),minimum=p=>p.type==='simple'?p.price:Math.min(...(p.variants.some(v=>available(p,v))?p.variants.filter(v=>available(p,v)):p.variants).map(v=>v.price),Infinity);
function available(p,v){return p?.availability==='in_stock'&&(p.type==='simple'||v?.availability==='in_stock')&&(!p.trackStock||(v||p).stock>0)}
const qtyMax=(p,v)=>p.trackStock?Math.min(99,(v||p).stock):99;
function persist(){try{localStorage.setItem('gpstore-bag-v2',JSON.stringify(bag))}catch{}$('count').textContent=bag.reduce((n,l)=>n+l.qty,0)}
const legal={'About us':'GPSTORE brings together gadgets, trending finds, educational toys and gifts.','Contact':'Contact GPSTORE on WhatsApp at +91 94006 49499.','Terms & Conditions':'Submitting an enquiry does not finalize a purchase. GPSTORE will confirm availability, delivery fees and the final order details directly.','Privacy Policy':'We store the delivery details you submit so GPSTORE can handle your enquiry. Continuing to WhatsApp shares the order details with GPSTORE through WhatsApp. Product reviews publish your name, rating, written review and any photo you submit. Contact us to request correction or deletion of your information.','Shipping & Returns':'Shipping fees, delivery time and return conditions are confirmed by GPSTORE before you finalize your order.'};
$('siteHeader').innerHTML='<a class="brand" href="index.html" aria-label="GPSTORE home"><img src="'+esc(imageUrl('assets/mark.png'))+'" alt="GP"><span>store</span></a><div class="tools"><a class="catalog-nav" href="catalog.html">Catalog</a><button type="button" id="headerSearchToggle" class="tool-link header-search-toggle" aria-label="Open search" aria-expanded="false" aria-controls="storeSearchPanel" title="Search">'+svg('search')+'</button><a class="tool-link bag-tool" href="cart.html" aria-label="Shopping bag">'+svg('cart')+'<span id="count">0</span></a></div>';
// Search is hidden by default and opens from the shared header icon.
const searchForm=document.createElement('form');searchForm.className='store-search';searchForm.id='storeSearchPanel';searchForm.hidden=true;searchForm.method='get';searchForm.action='catalog.html';searchForm.setAttribute('role','search');
searchForm.innerHTML='<div class="store-search-field">'+svg('search')+'<input type="search" name="q" id="storeSearch" placeholder="Search products, brands, keywords…" aria-label="Search all products" maxlength="150" value="'+esc(params.get('q')||'')+'"><button type="submit">Search</button></div>';
$('siteHeader').after(searchForm);
const headerSearchToggle=$('headerSearchToggle');
function toggleStoreSearch(open,returnFocus=false){
 searchForm.hidden=!open;
 headerSearchToggle.setAttribute('aria-expanded',String(open));
 headerSearchToggle.setAttribute('aria-label',open?'Close search':'Open search');
 headerSearchToggle.title=open?'Close search':'Search';
 if(open)$('storeSearch').focus({preventScroll:true});
 else if(returnFocus)headerSearchToggle.focus({preventScroll:true});
}
headerSearchToggle.addEventListener('click',()=>toggleStoreSearch(searchForm.hidden,!searchForm.hidden));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!searchForm.hidden){event.preventDefault();toggleStoreSearch(false,true)}});

$('siteFooter').innerHTML='<div><img src="'+esc(imageUrl('assets/mark.png'))+'" alt="GP"><h2>Good finds live here.</h2><p>Gadgets, play and thoughtful little gifts.</p><div class="footer-social"><a href="https://www.instagram.com/gpstore.in/" target="_blank" rel="noopener noreferrer"><img src="'+esc(imageUrl('assets/instagram-logo.svg'))+'" alt="" width="24" height="24"><span>Instagram</span></a><a href="https://wa.me/919400649499" target="_blank" rel="noopener noreferrer"><img src="'+esc(imageUrl('assets/whatsapp-logo.svg'))+'" alt="" width="24" height="24"><span>WhatsApp</span></a></div></div><div class="footer-links">'+Object.keys(legal).map(k=>'<button data-info="'+esc(k)+'">'+esc(k)+'</button>').join('')+'<button id="installApp" type="button" hidden>Install app</button></div><small>© 2026 GPSTORE. All rights reserved.</small><div class="footer-sponsor"><span>Developed by</span><a href="https://quartzwebsolutions.com" target="_blank" rel="noopener noreferrer"><img src="'+esc(imageUrl('assets/quartz-footer-logo.png'))+'" alt="Quartz Web Solutions logo"><span>Quartz Web Solutions</span></a></div>';
persist();
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.close)$(b.dataset.close).close();if(b.dataset.info){$('infoContent').innerHTML='<h2>'+esc(b.dataset.info)+'</h2><p>'+esc(legal[b.dataset.info])+'</p>';$('info').showModal()}});
let toastTimer;function toast(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',1800)}
function categories(){
 const container=$('categories');if(!container)return;container.setAttribute('aria-busy','false');
 container.innerHTML=state.categories.map(c=>'<a class="category" href="'+catUrl(c.id)+'"><span class="category-media">'+(c.image?'<img class="category-image" src="'+esc(imageUrl(c.image))+'" alt="" loading="lazy" decoding="async" draggable="false">':'<span class="category-image category-placeholder" aria-hidden="true">'+svg('box')+'</span>')+'</span><span class="category-label"><span>'+esc(c.name)+'</span><span class="category-arrow" aria-hidden="true">'+svg('upRight')+'</span></span></a>').join('')||'<p>No categories available.</p>';
 // A removed or invalid photo falls back to a neutral illustration, not a broken image.
 container.querySelectorAll('img.category-image').forEach(image=>{function fallback(){const placeholder=document.createElement('span');placeholder.className='category-image category-placeholder';placeholder.setAttribute('aria-hidden','true');placeholder.innerHTML=svg('box');image.replaceWith(placeholder)}image.addEventListener('error',fallback,{once:true});if(image.complete&&!image.naturalWidth)fallback()});
}
const scrollBehavior=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
// Native touch swipes, plus click-and-drag with a desktop mouse.
function enableMouseDrag(track,step){
 let gesture=null,suppressClick=false;
 track.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==0)return;
  suppressClick=false;gesture={id:e.pointerId,x:e.clientX,left:track.scrollLeft,dragging:false};
 });
 track.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId||!(e.buttons&1))return;
  const dx=e.clientX-gesture.x;
  if(!gesture.dragging&&Math.abs(dx)<7)return;
  if(!gesture.dragging){gesture.dragging=true;track.classList.add('mouse-dragging');track.setPointerCapture(e.pointerId)}
  e.preventDefault();track.scrollLeft=gesture.left-dx;
 });
 const finish=e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  if(gesture.dragging){suppressClick=true;track.classList.remove('mouse-dragging');const size=Math.max(1,step());track.scrollTo({left:Math.round(track.scrollLeft/size)*size,behavior:scrollBehavior()});}
  gesture=null;
 };
 track.addEventListener('pointerup',finish);track.addEventListener('pointercancel',finish);
 track.addEventListener('lostpointercapture',finish);
 track.addEventListener('dragstart',e=>e.preventDefault());
 track.addEventListener('click',e=>{if(suppressClick&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppressClick=false}},true);
}
// Banner order follows admin sort order (then the existing record order).
// Uploaded banners are the only banners rendered on mobile when any are active.
const mobileBannerQuery='(max-width:800px), (hover:none) and (pointer:coarse)';
function isMobileBannerLayout(media,navigatorInfo){
 return media.matches||navigatorInfo.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigatorInfo.userAgent||'');
}
function activePromotions(rows){
 return (Array.isArray(rows)?rows:[]).filter(b=>b&&b.active!==false&&b.image
  &&!/(?:^|\/)(?:[a-f0-9]{16}-)?gp-default-banner\.png(?:[?#].*)?$/i.test(b.image)
  &&!((b.id==='opening'&&b.image==='assets/banner-opening.webp'&&b.alt==='Online ordering coming soon'&&!b.link)
  ||(b.id==='progress'&&b.image==='assets/banner-progress.webp'&&b.alt==='Work in progress'&&!b.link)));
}
function bannerSlides(promotions,isMobile){
 const brand={image:'assets/gp-default-banner.png',alt:'GPSTORE',builtIn:true};
 if(isMobile)return promotions.length?promotions:[brand];
 const filler={...brand,filler:true};
 return [promotions[1]||filler,promotions[0]||brand,promotions[2]||filler,...promotions.slice(3)];
}
function slider(){
 let promotions=activePromotions(state.banners);
 const track=$('slider'),dots=$('dots'),mobileMedia=matchMedia(mobileBannerQuery),isMobile=()=>isMobileBannerLayout(mobileMedia,navigator);
 const visible=()=>[...track.children].filter(el=>!el.hidden&&getComputedStyle(el).display!=='none');
 const step=()=>{const items=visible();return items.length>1?items[1].offsetLeft-items[0].offsetLeft:track.clientWidth};
 const last=()=>Math.max(0,Math.ceil((track.scrollWidth-track.clientWidth)/Math.max(1,step())-.01));
 function sync(){const active=Math.min(last(),Math.round(track.scrollLeft/Math.max(1,step())));[...dots.children].forEach((b,i)=>{b.classList.toggle('active',i===active);b.setAttribute('aria-current',i===active?'true':'false')})}
 function layout(){const n=last()+1;dots.innerHTML=Array.from({length:n},(_,i)=>'<button type="button" data-slide="'+i+'" aria-label="Show banner group '+(i+1)+'"></button>').join('');dots.hidden=n===1;sync()}
 let renderedMobile=null;
 function render(){
  const mobile=isMobile(),hasPromotions=promotions.length>0;
  renderedMobile=mobile;
  track.classList.toggle('banner-mobile-layout',mobile);
  track.dataset.hasPromotions=String(hasPromotions);
  const slides=bannerSlides(promotions,mobile);
  track.innerHTML=slides.map((b,i)=>'<div class="banner-slide'+(b.builtIn?' banner-default':'')+(b.filler?' banner-filler':'')+'"'+(b.filler?' aria-hidden="true"':'')+'>'+(b.link?'<a href="'+esc(b.link)+'">':'')+'<img src="'+esc(imageUrl(b.image))+'" alt="'+esc(b.filler?'':b.alt)+'" width="1795" height="876" decoding="async" draggable="false" '+(i<(mobile?1:3)?'fetchpriority="high"':'loading="lazy"')+'>'+(b.link?'</a>':'')+'</div>').join('');
  track.setAttribute('aria-busy','false');
  $('promoBanners').hidden=false;
  track.scrollLeft=0;layout();
 }
 const go=i=>track.scrollTo({left:Math.max(0,Math.min(last(),i))*step(),behavior:scrollBehavior()});
 dots.onclick=e=>{const b=e.target.closest('[data-slide]');if(b)go(Number(b.dataset.slide))};
 track.addEventListener('scroll',sync,{passive:true});
 track.addEventListener('keydown',e=>{if(e.target===track&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();go(Math.round(track.scrollLeft/Math.max(1,step()))+(e.key==='ArrowRight'?1:-1))}});
 function onLayoutChange(){if(isMobile()!==renderedMobile)render();else layout()}
 if(mobileMedia.addEventListener)mobileMedia.addEventListener('change',onLayoutChange);else mobileMedia.addListener(onLayoutChange);
 window.addEventListener('resize',onLayoutChange,{passive:true});
 enableMouseDrag(track,step);render();
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(onLayoutChange).observe(track);
 // Reuse the carousel when a reopened mobile homepage receives fresh admin data.
 return rows=>{const next=activePromotions(rows);if(JSON.stringify(next)!==JSON.stringify(promotions)){promotions=next;render()}};
}
let updateHomeBanners=null;
let homeBannerInitialDone=false,homeBannerRefreshPending=false,lastHomeBannerRefresh=0;
async function refreshHomeBanners(){
 if(!homeBannerInitialDone||document.hidden||homeBannerRefreshPending||Date.now()-lastHomeBannerRefresh<1500)return;
 homeBannerRefreshPending=true;lastHomeBannerRefresh=Date.now();
 try{
  const latest=await api('/api/store');
  if(!Array.isArray(latest.banners))return;
  state.banners=latest.banners;
  if(updateHomeBanners)updateHomeBanners(latest.banners);else updateHomeBanners=slider();
 }catch{}finally{homeBannerRefreshPending=false}
}

// The embed URL is constructed from a validated shortcode, never arbitrary HTML.
const reelCode=r=>String(r.shortcode||'').match(/^[A-Za-z0-9_-]{1,100}$/)?.[0]||'';
// Keep the /p/ route for Instagram posts that contain Reels; existing /reel/ records stay compatible.
const reelUrl=r=>'https://www.instagram.com/'+(/^https:\/\/www\.instagram\.com\/p\//.test(r.url||'')?'p':'reel')+'/'+reelCode(r)+'/';
function reelEmbed(r,title,preview=false){
 return '<iframe class="'+(preview?'reel-preview-frame':'reel-player-frame')+'" src="'+reelUrl(r)+'embed/" title="'+esc(title)+'" scrolling="no" '+(preview?'loading="lazy" tabindex="-1" aria-hidden="true"':'allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen')+' referrerpolicy="strict-origin-when-cross-origin"></iframe>';
}

// Fit the whole Instagram document, not a widened/cropped part of it.
// Instagram may report its measured content height; otherwise reserve enough
// room for a portrait video plus the standard header and footer.
function reelFrameGeometry(availableWidth,availableHeight,measuredHeight=0,minWidth=0){
 const viewportWidth=Math.max(1,availableWidth);
 const width=Math.max(326,Math.round(viewportWidth));
 const height=measuredHeight||Math.ceil(width*16/9+230);
 const fitWidth=viewportWidth/width;
 const fitHeight=Math.max(1,availableHeight)/height;
 const minimum=Math.min(fitWidth,minWidth/width);
 const scale=Math.min(fitWidth,Math.max(minimum,fitHeight),1);
 const shownWidth=width*scale,shownHeight=height*scale;
 return {width,height,scale,shownWidth,shownHeight,left:Math.max(0,(viewportWidth-shownWidth)/2)};
}
function instagramMeasure(data){
 try{
  if(typeof data==='string')data=JSON.parse(data);
  if(!data||data.type!=='MEASURE')return 0;
  let details=data.details;
  if(typeof details==='string')details=JSON.parse(details);
  const height=Number(details?.height??data.height);
  return Number.isFinite(height)&&height>=160&&height<=6000?Math.ceil(height):0;
 }catch{return 0}
}
const reelFrameSizers=new Map();
window.addEventListener('message',event=>{
 if(event.origin!=='https://www.instagram.com'&&event.origin!=='https://instagram.com')return;
 const controller=reelFrameSizers.get(event.source);
 if(!controller)return;
 const height=instagramMeasure(event.data);
 if(height)controller.measure(height);
});
function watchReelFrame(frame,box,dialog=null){
 let logicalWidth=0,measuredHeight=0,closed=false;
 const fit=()=>{
  if(closed||!box.clientWidth)return;
  const idealWidth=Math.max(326,Math.round(box.clientWidth));
  if(idealWidth!==logicalWidth){logicalWidth=idealWidth;measuredHeight=0}
  // Keep the popup's header and external link visible for normal portrait
  // content. On very short screens or long posts the outer popup can scroll.
  const limit=dialog?Math.max(160,Math.floor((window.visualViewport?.height||window.innerHeight)*.92-dialog.querySelector('.reel-dialog-heading').offsetHeight-dialog.querySelector('.reel-external').offsetHeight-60)):box.clientHeight;
  const geometry=reelFrameGeometry(box.clientWidth,limit,measuredHeight,dialog?260:0);
  const {width,height,scale,shownHeight,left}=geometry;
  if(dialog)box.style.height=Math.ceil(shownHeight)+'px';
  frame.style.width=width+'px';frame.style.height=height+'px';
  frame.style.left=left+'px';
  frame.style.top=(dialog?0:Math.max(0,(box.clientHeight-shownHeight)/2))+'px';
  frame.style.transform='scale('+scale+')';
 };
 const controller={fit,measure(height){if(height!==measuredHeight){measuredHeight=height;fit()}}};
 const source=frame.contentWindow;
 if(source)reelFrameSizers.set(source,controller);
 const onResize=()=>fit();
 window.addEventListener('resize',onResize,{passive:true});
 if(dialog)window.visualViewport?.addEventListener('resize',onResize,{passive:true});
 const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(fit):null;
 observer?.observe(box);
 fit();
 return {fit,dispose(){closed=true;observer?.disconnect();window.removeEventListener('resize',onResize);if(dialog)window.visualViewport?.removeEventListener('resize',onResize);if(source)reelFrameSizers.delete(source)}};
}
function playReel(r){
 const dialog=document.createElement('dialog');dialog.className='reel-dialog';dialog.setAttribute('aria-label',r.title||'Instagram Reel');
 dialog.innerHTML='<div class="reel-dialog-heading"><h2>'+esc(r.title||'Instagram Reel')+'</h2><button type="button" class="reel-close" aria-label="Close reel">'+svg('close')+'</button></div><div class="reel-player">'+reelEmbed(r,r.title||'Instagram Reel')+'</div><a class="reel-external" href="'+reelUrl(r)+'" target="_blank" rel="noopener noreferrer">View on Instagram '+svg('upRight')+'</a>';
 document.body.append(dialog);
 dialog.querySelector('.reel-close').onclick=()=>dialog.close();
 dialog.showModal();
 const sizer=watchReelFrame(dialog.querySelector('iframe'),dialog.querySelector('.reel-player'),dialog);
 dialog.addEventListener('close',()=>{sizer.dispose();dialog.remove()},{once:true});
}
function renderReels(){
 const reels=(state.reels||[]).filter(reelCode),section=$('homeReels');if(!reels.length)return;
 section.hidden=false;const track=$('reelTrack'),buttons=[...section.querySelectorAll('[data-direction]')];
 buttons[0].innerHTML=svg('arrow');buttons[0].classList.add('reel-prev');buttons[1].innerHTML=svg('arrow');
 track.innerHTML=reels.map((r,i)=>'<article class="reel-card'+(r.image?' reel-has-cover':'')+'"><div class="reel-visual">'+(r.image?'<img src="'+esc(imageUrl(r.image))+'" alt="" loading="lazy" decoding="async" draggable="false">':reelEmbed(r,r.title||'Instagram Reel '+(i+1),true))+'</div><button class="reel-open" type="button" data-reel="'+i+'" aria-label="Play '+esc(r.title||'Instagram Reel '+(i+1))+'">'+(r.image?'<span class="reel-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>':'')+'<span class="reel-label"><img src="'+esc(imageUrl('assets/instagram-logo.svg'))+'" alt=""><span>'+esc(r.title||'Watch Reel')+'</span></span></button></article>').join('');
 const cards=[...track.querySelectorAll('.reel-card')];
 // Center short desktop rows as a single group, without affecting swipeable rows.
 track.classList.toggle('reel-track-centered',cards.length<5);
 const step=()=>cards.length>1?cards[1].offsetLeft-cards[0].offsetLeft:cards[0].offsetWidth;
 function sync(){
  buttons[0].disabled=track.scrollLeft<=2;buttons[1].disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-2;
  buttons[0].parentElement.hidden=track.scrollWidth<=track.clientWidth+2;
  let closest=0,distance=Infinity;const center=track.getBoundingClientRect().left+track.clientWidth/2;
  cards.forEach((c,i)=>{const rect=c.getBoundingClientRect();const d=Math.abs(rect.left+rect.width/2-center);if(d<distance){distance=d;closest=i}});
  cards.forEach((c,i)=>c.classList.toggle('is-centered',i===closest));
 }
 function move(direction){track.scrollBy({left:direction*step(),behavior:scrollBehavior()})}
 enableMouseDrag(track,step);
 buttons.forEach(b=>b.onclick=()=>move(Number(b.dataset.direction)));
 track.addEventListener('scroll',sync,{passive:true});
 track.addEventListener('keydown',e=>{if(e.target===track&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}});
 track.onclick=e=>{const b=e.target.closest('[data-reel]');if(b)playReel(reels[Number(b.dataset.reel)])};
 // Preview cards remain horizontally swipeable; each frame independently
 // scales to contain its entire measured page rather than clipping the edges.
 const sizers=cards.map(c=>{const box=c.querySelector('.reel-visual'),frame=box.querySelector('iframe');return frame?watchReelFrame(frame,box):null}).filter(Boolean);
 function fit(){sizers.forEach(sizer=>sizer.fit());sync()}
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(fit).observe(track);
 fit();
}

function offered(p){return p.type==='simple'?p.price<p.regularPrice:p.variants.some(v=>v.price<v.regularPrice)}
function productAvailability(p){return p.type==='simple'?available(p,null):p.variants.some(v=>available(p,v))}
function emptyItems(message='No available items'){return '<div class="empty-items" role="status">'+svg('box')+'<h2>'+esc(message)+'</h2><p>'+esc(message==='No available items'?'Check back soon for new items.':'Try changing your filters.')+'</p><a class="secondary" href="catalog.html">Browse all categories</a></div>'}
function productCards(rows,emptyMessage='No available items',target=$('products')){target.innerHTML=rows.map((p,i)=>{const price=minimum(p),av=productAvailability(p),offer=offered(p),original=p.type==='simple'?p.regularPrice:0,priority=i===0&&['catalog','category','offers'].includes(page)&&target.id==='products';return '<article class="product">'+(offer?'<span class="offer-badge">Offer</span>':'')+'<a class="product-image" href="'+productUrl(p.id)+'"><img src="'+esc(firstImage(p))+'" alt="'+esc(p.name)+'" width="750" height="1000" loading="'+(priority?'eager':'lazy')+'" decoding="async" fetchpriority="'+(priority?'high':'low')+'" draggable="false"></a><a class="product-name" href="'+productUrl(p.id)+'"><h3>'+esc(p.name)+'</h3></a><p>'+esc(state.categories.find(c=>c.id===p.category)?.name||'')+'</p><div class="product-bottom"><span class="price">'+(Number.isFinite(price)?(p.type==='simple'?'':'From ')+money(price):'Unavailable')+(offer&&original>price?'<s>'+money(original)+'</s>':'')+'</span><a class="add" aria-label="View '+esc(p.name)+'" href="'+productUrl(p.id)+'">'+svg(av?'plus':'upRight')+'</a></div>'+(!av?'<p class="stock-note">Out of stock</p>':'')+'</article>'}).join('')||emptyItems(emptyMessage)}
function sortRows(rows,sort){return sort==='featured'?rows:rows.sort((a,b)=>{const x=minimum(a),y=minimum(b);return !Number.isFinite(x)?Number.isFinite(y)?1:0:!Number.isFinite(y)?-1:(sort==='low'?1:-1)*(x-y)})}
function validCategory(id){return state.categories.some(c=>c.id===id)?id:''}
function subcategories(rows,cat){return [...new Set(rows.filter(p=>inCategory(p,cat)).map(p=>p.subcategory).filter(Boolean))].sort((a,b)=>a.localeCompare(b))}
function shareButton(button,title,path){
 if(!button)return;button.innerHTML=svg('share');button.title='Share '+title;
 button.onclick=()=>sharePage(title,path);
}
async function sharePage(title,path){
 const url=new URL(path,location.origin+'/').href;
 if(navigator.share){
  try{await navigator.share({title:title+' — GPSTORE',url});return}catch(e){if(e?.name==='AbortError')return}
 }
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(url);toast('Link copied');return}catch{}}
 // Accessible copy fallback for browsers that block clipboard permissions.
 const dialog=document.createElement('dialog');dialog.className='listing-dialog';dialog.setAttribute('aria-label','Share link');
 dialog.innerHTML='<div class="dialog-heading"><h2>Share link</h2><button type="button" class="dialog-close" aria-label="Close">'+svg('close')+'</button></div><label class="dialog-label">Copy this link<input class="share-url" readonly></label><button type="button" class="dialog-apply">Copy link</button>';
 document.body.append(dialog);const input=dialog.querySelector('input');input.value=url;dialog.querySelector('.dialog-close').onclick=()=>dialog.close();
 dialog.querySelector('.dialog-apply').onclick=()=>{input.focus();input.select();let copied=false;try{copied=document.execCommand('copy')}catch{}if(copied){dialog.close();toast('Link copied')}};
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();input.select();
}
const sortChoices=[['featured','Featured'],['low','Price: low to high'],['high','Price: high to low']];
const stockChoices=[['available','In stock'],['','All items'],['offer','On offer']];
function listingControls(root,rows,opts,draw){
 const fixed=opts.category||'',allowCat=!!opts.allowCategory,offerOnly=!!opts.offerOnly;
 const filter={cat:fixed||validCategory(opts.initialCategory||''),sub:'',stock:offerOnly?'offer':opts.initialStock??'available',sort:'featured'};
 root.innerHTML='<button class="listing-button" type="button" data-listing="filter" aria-haspopup="dialog">'+svg('filter')+'<span>Filter</span></button><button class="listing-button" type="button" data-listing="sort" aria-haspopup="dialog">'+svg('sort')+'<span>Sort</span></button>';
 const filterBtn=root.querySelector('[data-listing="filter"]'),sortBtn=root.querySelector('[data-listing="sort"]');
 const dialog=document.createElement('dialog');dialog.className='listing-dialog';document.body.append(dialog);
 function render(reset=true){filterBtn.classList.toggle('is-active',!!(filter.sub||(allowCat&&filter.cat)||(!offerOnly&&filter.stock!=='available')));sortBtn.classList.toggle('is-active',filter.sort!=='featured');draw(filter,reset)}
 function setupDialog(title,body){dialog.setAttribute('aria-label',title);dialog.innerHTML='<div class="dialog-heading"><h2>'+title+'</h2><button type="button" class="dialog-close" aria-label="Close">'+svg('close')+'</button></div>'+body;dialog.querySelector('.dialog-close').onclick=()=>dialog.close();dialog.showModal()}
 function selectOptions(entries,selected){return entries.map(([v,label])=>'<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(label)+'</option>').join('')}
 function radioOptions(entries,selected,name){return '<div class="dialog-options">'+entries.map(([v,label])=>'<label class="radio-choice"><input type="radio" name="'+name+'" value="'+esc(v)+'"'+(v===selected?' checked':'')+'><span>'+esc(label)+'</span></label>').join('')+'</div>'}
 filterBtn.onclick=()=>{
  const cats=[['','All categories'],...state.categories.map(c=>[c.id,c.name])];
  setupDialog('Filter','<form class="filter-form">'+(allowCat?'<label class="dialog-label">Category<select name="category">'+selectOptions(cats,filter.cat)+'</select></label>':'')+'<label class="dialog-label subcategory-control">Subcategory<select name="subcategory"></select></label>'+(!offerOnly?'<fieldset><legend>Availability</legend>'+radioOptions(stockChoices,filter.stock,'availability')+'</fieldset>':'')+'<div class="dialog-actions"><button type="button" class="dialog-reset">Reset</button><button type="submit" class="dialog-apply">Apply filters</button></div></form>');
  const form=dialog.querySelector('form'),category=form.elements.namedItem('category'),sub=form.elements.namedItem('subcategory'),subLabel=sub.closest('label');
  function syncSub(previous){const values=subcategories(rows,category?.value||fixed);sub.innerHTML=selectOptions([['','All subcategories'],...values.map(v=>[v,v])],values.includes(previous)?previous:'');subLabel.hidden=!values.length;sub.disabled=!values.length}
  syncSub(filter.sub);
  if(category)category.onchange=()=>syncSub('');
  form.querySelector('.dialog-reset').onclick=()=>{filter.cat=fixed;filter.sub='';filter.stock=offerOnly?'offer':opts.initialStock??'available';dialog.close();render()};
  form.onsubmit=e=>{e.preventDefault();filter.cat=category?.value||fixed;filter.sub=sub.disabled?'':sub.value;if(!offerOnly)filter.stock=form.elements.namedItem('availability').value;dialog.close();render()};
 };
 sortBtn.onclick=()=>{
  setupDialog('Sort by','<form class="sort-form">'+radioOptions(sortChoices,filter.sort,'sort')+'</form>');const form=dialog.querySelector('form');form.onclick=e=>{const radio=e.target.closest('input[type=radio]');if(!radio)return;filter.sort=radio.value;dialog.close();render()};form.onchange=()=>{if(dialog.open){filter.sort=form.elements.namedItem('sort').value;dialog.close();render()}};
  form.onsubmit=e=>e.preventDefault();
 };
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()});
 render();return {refresh:()=>render(false)};
}
function filteredRows(rows,filter){return sortRows(rows.filter(p=>inCategory(p,filter.cat)&&(!filter.sub||p.subcategory===filter.sub)&&(!filter.stock||(filter.stock==='offer'?offered(p)&&productAvailability(p):productAvailability(p)))),filter.sort)}
function searchMatches(p,query){
 const normalize=v=>String(v||'').normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const terms=normalize(query).split(/\s+/).filter(Boolean);
 const searchable=normalize([p.name,p.description,p.keywords,p.barcode,p.subcategory,state.categories.find(c=>c.id===p.category)?.name,...(p.variants||[]).flatMap(v=>[v.color,v.value])].join(' '));
 return terms.every(t=>searchable.includes(t));
}
function renderCatalog(){
 categories();shareButton($('shareCatalog'),'catalogue','catalog.html');
 const selected=state.categories.find(c=>c.id===(params.get('category')||params.get('cat'))||c.name.toLowerCase()===(params.get('category')||'').toLowerCase());
 let limit=20,query=(params.get('q')||'').trim();const more=$('catalogMore');
 const list=listingControls($('catalogControls'),state.products,{allowCategory:true,initialCategory:selected?.id,initialStock:query?'':'available'},(filter,reset)=>{
  if(reset)limit=20;const rows=filteredRows(state.products.filter(p=>searchMatches(p,query)),filter);$('catalogTitle').textContent=query?'Search results for “'+query+'”':state.categories.find(c=>c.id===filter.cat)?.name||'All products.';$('searchResults').hidden=false;$('catalogCount').textContent=rows.length+' product'+(rows.length===1?'':'s');productCards(rows.slice(0,limit),(query||filter.sub||filter.stock==='offer')?'No matching items':'No available items');more.hidden=rows.length<=limit;
 });more.onclick=()=>{limit+=20;list.refresh()};if(query)requestAnimationFrame(()=>$('searchResults').scrollIntoView({block:'start'}));
}
function renderCategory(){
 const c=state.categories.find(c=>c.id===params.get('category'));
 if(!c){$('heading').textContent='Category not found';$('categoryControls').hidden=true;$('shareCategory').hidden=true;$('products').innerHTML=emptyItems('Category not found');$('more').hidden=true;return}
 document.title=c.name+' — GPSTORE';$('heading').textContent=c.name;shareButton($('shareCategory'),c.name,catUrl(c.id));
 const rows=state.products.filter(p=>inCategory(p,c.id));let limit=20;const more=$('more');
 const list=listingControls($('categoryControls'),rows,{category:c.id},(filter,reset)=>{
  if(reset)limit=20;const result=filteredRows(rows,filter);productCards(result.slice(0,limit),filter.sub||filter.stock==='offer'?'No matching items':'No available items');more.hidden=result.length<=limit;
 });more.onclick=()=>{limit+=20;list.refresh()};
}
function renderOffers(){
 const rows=state.products.filter(p=>offered(p)&&productAvailability(p));
 listingControls($('offerControls'),rows,{allowCategory:true,offerOnly:true},filter=>productCards(filteredRows(rows,filter),'No matching items'));$('offerControls').hidden=false;
}
function addBag(p,v,qty){const key=v?.id||'',line=bag.find(l=>l.productId===p.id&&l.variantId===key);if(!available(p,v)||qty<1||qty+(line?.qty||0)>qtyMax(p,v)){toast('Requested quantity is unavailable');return false}if(line)line.qty+=qty;else bag.push({productId:p.id,variantId:key,qty});persist();toast('Added to bag');return true}
const reviewStars=n=>'<span class="product-review-stars" role="img" aria-label="'+Number(n)+' out of 5 stars">'+Array.from({length:5},(_,i)=>'<span class="'+(i<n?'filled':'')+'">'+svg('star')+'</span>').join('')+'</span>';
function renderProductReviews(p){
 const section=document.createElement('section');section.className='product-reviews';section.id='reviews';section.hidden=true;
 section.innerHTML='<div class="product-review-heading"><div><h2>Customer reviews</h2><p class="review-overview" role="status"></p></div></div><div class="public-review-list"></div><button class="secondary more-reviews" type="button" hidden>Load more reviews</button>';
 $('productContent').append(section);
 const summary=section.querySelector('.review-overview'),list=section.querySelector('.public-review-list'),more=section.querySelector('.more-reviews');
 let next=0,loading=false;
 async function load(){if(loading||next===null)return;loading=true;more.disabled=true;try{
  const response=await api('/api/product-reviews/'+encodeURIComponent(p.id)+'?offset='+next);
  if(!section.isConnected)return;
  if(!response.total){section.hidden=true;next=null;return}
  section.hidden=false;summary.textContent=response.total?Number(response.average).toFixed(1)+' / 5 · '+response.total+' '+(response.total===1?'review':'reviews'):'No reviews yet.';
  if(next===0)list.innerHTML='';
  list.insertAdjacentHTML('beforeend',response.items.map(r=>'<article class="public-review-card"><div class="public-review-top"><strong>'+esc(r.name)+'</strong><time datetime="'+esc(r.createdAt)+'">'+esc(new Date(r.createdAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))+'</time></div>'+reviewStars(r.rating)+'<p>'+esc(r.description)+'</p>'+(r.image?'<a class="public-review-photo" href="'+esc(imageUrl(r.image))+'" target="_blank" rel="noopener"><img src="'+esc(imageUrl(r.image))+'" alt="Review photo by '+esc(r.name)+'" width="1000" height="750" loading="lazy" decoding="async" draggable="false"></a>':'')+'</article>').join(''));
  next=response.next;more.hidden=next===null;
 }catch(e){if(!section.hidden){summary.textContent=e.message;more.textContent='Try again';more.hidden=false}}finally{loading=false;more.disabled=false}}
 more.onclick=()=>{more.textContent='Load more reviews';load()};load();
}
let activeProductGallery=null;
function detail(){activeProductGallery?.destroy();activeProductGallery=null;const p=findProduct(params.get('item'));if(!p){$('productContent').innerHTML='<h1>Product not found.</h1><a class="primary" href="catalog.html">Browse categories</a>';return}
document.title=p.name+' — GPSTORE';const c=state.categories.find(c=>c.id===p.category),policies=state.policies.filter(t=>p.policyIds.includes(t.id));let selected=null,color=selection?.color||'',value=selection?.value||'',photo=selection?.photo||0,qty=selection?.qty||1;
$('productContent').innerHTML='<a class="back-link" href="'+catUrl(p.category)+'">'+svg('back')+' '+esc(c?.name||'Category')+'</a><div class="detail-layout"><div class="detail-gallery" id="productGallery" role="region" aria-label="Product images"><div class="detail-photo gallery-viewport"><div class="gallery-track" tabindex="0" aria-label="Swipe or use arrow keys to view product images"></div><button type="button" class="gallery-nav gallery-prev" data-gallery-prev aria-label="Previous image" hidden>'+svg('arrow')+'</button><button type="button" class="gallery-nav gallery-next" data-gallery-next aria-label="Next image" hidden>'+svg('arrow')+'</button><span class="gallery-count" aria-live="polite" hidden></span></div><div id="thumbs" class="thumbs" aria-label="Choose a product image"></div></div><div class="detail-copy"><p class="detail-category">'+esc(c?.name||'')+'</p><div class="page-heading detail-heading"><h1>'+esc(p.name)+'</h1><button class="share-button" id="shareProduct" type="button" aria-label="Share product"></button></div><div id="detailPrice" class="detail-price"></div><p class="detail-description">'+esc(p.description)+'</p><div id="options"></div><p id="availability" class="stock-status"></p><label class="quantity-label" for="qty">Quantity</label><div class="quantity-control"><button id="minus">−</button><input id="qty" type="number" min="1" max="99" value="1" aria-label="Quantity"><button id="plus">+</button></div><div class="order-actions"><button class="primary" id="orderNow">Buy now</button><button class="secondary" id="addQty">Add to bag</button></div><div class="delivery-section"><img src="'+esc(imageUrl('assets/delivery.svg'))+'" width="340" height="90" draggable="false" decoding="async" alt="Order placed, packed and shipped, delivered"></div></div></div>'+(policies.length?'<section class="product-policy-section"><h2>Product policies</h2><div class="policy-grid">'+policies.map(t=>'<article>'+svg(t.icon)+'<span>'+esc(t.text)+'</span></article>').join('')+'</div></section>':'')+(p.youtubeId?'<section class="video-section"><h2>What is It</h2><div class="product-video"><iframe title="Product video" loading="lazy" src="https://www.youtube-nocookie.com/embed/'+esc(p.youtubeId)+'" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div></section>':'');
const gallery=activeProductGallery=createProductGallery($('productGallery'),p.name,i=>{photo=i;if(selection)selection.photo=i});
renderProductReviews(p);
const related=state.products.filter(item=>item.id!==p.id&&item.category===p.category&&productAvailability(item));
for(let i=related.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[related[i],related[j]]=[related[j],related[i]]}
{
 const section=document.createElement('section');section.className='related-section';section.innerHTML='<div class="related-heading"><h2>You may also like</h2><div class="related-controls"><button type="button" aria-label="Previous products" data-direction="-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m15 5-7 7 7 7"/></svg></button><button type="button" aria-label="Next products" data-direction="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m9 5 7 7-7 7"/></svg></button></div></div><div class="related-track" tabindex="0" aria-label="Related products"></div>';
 $('productContent').append(section);const track=section.querySelector('.related-track');if(related.length)productCards(related.slice(0,10),'',track);
 track.insertAdjacentHTML('beforeend','<a class="explore-catalogue" href="catalog.html"><span>Explore more catalogue</span><span class="explore-catalogue-arrow">'+svg('upRight')+'</span></a>');
 const buttons=section.querySelectorAll('button[data-direction]');const sync=()=>{buttons[0].disabled=track.scrollLeft<=2;buttons[1].disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-2};
 buttons.forEach(b=>b.onclick=()=>track.scrollBy({left:Number(b.dataset.direction)*Math.max(1,track.clientWidth*.85),behavior:'smooth'}));track.addEventListener('scroll',sync,{passive:true});if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(()=>{if(!section.isConnected){observer.disconnect();return}sync()});observer.observe(track)}requestAnimationFrame(sync);
}
shareButton($('shareProduct'),p.name,productUrl(p.id));
function options(){let html='';if(p.type==='color_option'){const colors=[...new Set(p.variants.map(v=>v.color))];html+='<p class="option-label">Colour</p><div class="option-buttons">'+colors.map(v=>'<button class="option '+(v===color?'active':'')+'" data-color="'+esc(v)+'">'+esc(v)+'</button>').join('')+'</div>'}
if(p.type!=='simple'){const values=p.variants.filter(v=>p.type==='option'||v.color===color);html+='<p class="option-label">'+esc(p.optionTitle)+'</p><div class="option-buttons">'+values.map(v=>'<button class="option '+(v.value===value?'active':'')+'" data-value="'+esc(v.value)+'" '+(!available(p,v)?'disabled':'')+'>'+esc(v.value)+'</button>').join('')+'</div>'}
$('options').innerHTML=html}
function refresh(){selected=p.type==='simple'?null:p.variants.find(v=>v.value===value&&(p.type==='option'||v.color===color))||null;const chosen=selected||p,valid=available(p,selected);const price=selected?.price??(p.type==='simple'?p.price:minimum(p)),mrp=Math.max(selected?.mrp??p.mrp,selected?.regularPrice??p.regularPrice??0);$('detailPrice').innerHTML=Number.isFinite(price)?money(price)+(mrp>price?'<s>'+money(mrp)+'</s>':''):'Unavailable';$('availability').textContent=p.type!=='simple'&&!selected?'Select an available option':valid?'In stock'+(p.trackStock?' · '+chosen.stock+' available':''):'Out of stock';$('orderNow').disabled=$('addQty').disabled=!valid;const photos=selected?.image?[selected.image,...p.images.filter(x=>x!==selected.image)]:p.images;const images=photos.length?photos:[firstImage(p)];photo=gallery.setImages(images,photo);const max=valid?qtyMax(p,selected):1;qty=Math.min(max,Math.max(1,qty));$('qty').value=qty;$('qty').max=max;selection={color,value,photo,qty};options()}
if(p.type==='color_option'&&!p.variants.some(v=>v.color===color))color=p.variants.find(v=>available(p,v))?.color||p.variants[0]?.color||'';if(p.type!=='simple'&&!p.variants.some(v=>v.value===value&&(p.type==='option'||v.color===color)&&available(p,v)))value=p.variants.find(v=>(p.type==='option'||v.color===color)&&available(p,v))?.value||'';
$('options').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.color!==undefined){color=b.dataset.color;value=p.variants.find(v=>v.color===color&&available(p,v))?.value||''}if(b.dataset.value!==undefined)value=b.dataset.value;qty=1;photo=0;refresh()};$('minus').onclick=()=>{qty--;refresh()};$('plus').onclick=()=>{qty++;refresh()};$('qty').onchange=()=>{qty=parseInt($('qty').value)||1;refresh()};$('addQty').onclick=()=>addBag(p,selected,qty);$('orderNow').onclick=()=>{location.href='order.html?item='+encodeURIComponent(p.id)+'&variant='+encodeURIComponent(selected?.id||'')+'&qty='+qty};refresh()}
function lookup(l){const p=findProduct(l.productId),v=p?.variants.find(v=>v.id===l.variantId);return {p,v,valid:available(p,v)&&l.qty<=qtyMax(p,v),price:v?.price??p?.price??0}}
function cart(){const root=$('cartContent');function render(){if(!bag.length){root.innerHTML='<p>Your bag is empty.</p><a class="primary" href="catalog.html">Shop now</a>';return}let total=0,invalid=false;root.innerHTML=bag.map((l,i)=>{const {p,v,valid,price}=lookup(l);if(!valid)invalid=true;total+=price*l.qty;return '<div class="cart-row"><div class="bag-product"><img src="'+esc(imageUrl(v?.image||p?.images?.[0]))+'" alt="" width="750" height="1000" decoding="async" loading="lazy" draggable="false"><div><a href="'+productUrl(l.productId)+'"><strong>'+esc(p?.name||'Unavailable item')+'</strong></a><p>'+esc(v?[v.color,v.value].filter(Boolean).join(' / '):'')+'</p><strong>'+money(price*l.qty)+'</strong>'+(!valid?'<p>Quantity unavailable — adjust or remove.</p>':'')+'</div></div><div><button data-dec="'+i+'">−</button> '+l.qty+' <button data-inc="'+i+'">+</button><button data-remove="'+i+'">Remove</button></div></div>'}).join('')+'<h2>Subtotal '+money(total)+'</h2>'+(invalid?'<p>Update unavailable items to continue.</p>':'<a class="primary" href="order.html?cart=1">Checkout</a>')}
root.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.remove!==undefined)bag.splice(+d.remove,1);if(d.dec!==undefined){const l=bag[+d.dec];if(--l.qty<=0)bag.splice(+d.dec,1)}if(d.inc!==undefined){const l=bag[+d.inc],{p,v}=lookup(l);if(p&&l.qty<qtyMax(p,v))l.qty++}persist();render()};render()}
function order(){let lines=params.get('cart')==='1'?bag.map(x=>({...x})):[{productId:params.get('item'),variantId:params.get('variant')||'',qty:Math.min(99,Math.max(1,parseInt(params.get('qty'))||1))}];const root=$('orderContent');if(!lines.length||lines.some(l=>!lookup(l).valid)){root.innerHTML='<h1>Item or quantity unavailable.</h1><a class="primary" href="cart.html">Go to bag</a>';return}let total=0;root.innerHTML='<a class="back-link" href="catalog.html">'+svg('back')+' Continue shopping</a><h1>Order details.</h1><div class="checkout-layout"><div class="order-summary"><h2>Your order</h2>'+lines.map(l=>{const {p,v,price}=lookup(l);total+=price*l.qty;return '<div class="summary-item"><img class="order-img" src="'+esc(imageUrl(v?.image||p.images[0]))+'" alt="" width="750" height="1000" decoding="async" loading="lazy" draggable="false"><div><strong>'+esc(p.name)+'</strong><p>'+esc(v?[v.color,v.value].filter(Boolean).join(' / '):'')+' · Qty '+l.qty+'</p><strong>'+money(price*l.qty)+'</strong></div></div>'}).join('')+'<div class="summary-total"><strong>Subtotal</strong><strong>'+money(total)+'</strong></div></div><form id="orderForm" class="order-form"><h2>Delivery information</h2><label>Full name<input name="name" required autocomplete="name" maxlength="120"></label><label>Phone<input name="phone" required type="tel" autocomplete="tel" maxlength="20" placeholder="+91"></label><label>Delivery address<textarea name="address" required rows="3" maxlength="500" autocomplete="street-address"></textarea></label><label>Town / city<input name="city" required autocomplete="address-level2" maxlength="100"></label><label>State<input name="state" required autocomplete="address-level1" maxlength="100"></label><label>PIN code<input name="pin" required pattern="[0-9]{6}" inputmode="numeric" autocomplete="postal-code"></label><label>Order note (optional)<textarea name="note" rows="2" maxlength="300"></textarea></label><p class="order-disclosure">Your enquiry will be saved and WhatsApp will open. Send the prepared message to GPSTORE to confirm availability and shipping charges.</p><button class="primary" type="submit">Place order</button><p id="orderError" role="status"></p></form></div>'; let requestId=crypto.randomUUID(),lastSubmitted='';$('orderForm').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;b.setAttribute('aria-busy','true');b.innerHTML='<span class="order-spinner" aria-hidden="true"></span> Placing order…';$('orderError').textContent='';try{const payload=JSON.stringify(Object.fromEntries(new FormData(f)));if(lastSubmitted&&payload!==lastSubmitted)requestId=crypto.randomUUID();lastSubmitted=payload;const r=await api('/api/orders','POST',{...Object.fromEntries(new FormData(f)),lines,expectedTotal:Math.round(total*100)/100,requestId});if(params.get('cart')==='1'){bag=[];persist()}showOrderConfirmation(root,r)}catch(e){if($('orderError'))$('orderError').textContent=e.message;b.disabled=false;b.removeAttribute('aria-busy');b.textContent='Place order'}}}
function showOrderConfirmation(root,r){
 root.innerHTML='<section class="order-success" aria-labelledby="orderSuccessTitle"><div class="order-success-art" aria-hidden="true"><span class="success-ring"></span><span class="success-ring outer"></span><span class="success-dot dot-a"></span><span class="success-dot dot-b"></span><span class="success-dot dot-c"></span><span class="success-dot dot-d"></span><div class="success-check"><svg viewBox="0 0 52 52" fill="none"><path d="M12 26l10 10 19-20" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div><h1 id="orderSuccessTitle" tabindex="-1">Order request placed!</h1><p>Your enquiry has been saved. GPSTORE will confirm your order and share your tracking link.</p><div class="success-receipt"><div><span>Order reference</span><strong>'+esc(r.reference)+'</strong></div><div><span>Subtotal</span><strong>'+money(r.total)+'</strong></div></div><a id="orderWhatsApp" class="primary" href="'+esc(r.whatsappUrl)+'">Continue on WhatsApp '+svg('arrow')+'</a><p class="success-redirect" role="status">Opening WhatsApp shortly…</p><a id="orderContinueShopping" class="success-shopping" href="catalog.html">Continue shopping</a></section>';
 $('orderSuccessTitle').focus({preventScroll:true});window.scrollTo({top:0,behavior:'auto'});
 const delay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?700:2200;
 const timer=setTimeout(()=>{const note=root.querySelector('.success-redirect');if(note)note.textContent='If WhatsApp did not open, use the button above.';location.assign(r.whatsappUrl)},delay);
 $('orderWhatsApp').addEventListener('click',()=>{clearTimeout(timer);root.querySelector('.success-redirect').textContent='Send the prepared message to GPSTORE.'},{once:true});
 $('orderContinueShopping').addEventListener('click',()=>clearTimeout(timer),{once:true});
 window.addEventListener('pagehide',()=>clearTimeout(timer),{once:true});
}
async function main(){
 try{
  state=await api('/api/store');
  if(page==='home'){updateHomeBanners=slider();lastHomeBannerRefresh=Date.now();categories();renderReels();const offers=state.products.filter(p=>offered(p)&&productAvailability(p));if(offers.length){$('homeOffers').hidden=false;productCards(offers.slice(0,8))}}
  if(page==='catalog')renderCatalog();
  if(page==='category'){renderCategory();$('categoryReady').hidden=false}
  if(page==='product')detail();if(page==='cart')cart();if(page==='order')order();if(page==='offers')renderOffers();
 }catch(e){
  // Never guess that there are no active banners when the public API is unavailable.
  if(page==='home'&&!updateHomeBanners){$('promoBanners').hidden=true;$('slider').setAttribute('aria-busy','false');}
  const container=$('categories');if(container){container.replaceChildren();container.setAttribute('aria-busy','false')}
  $('loadError').hidden=false;$('loadError').textContent='Unable to load store. '+e.message;
 }finally{
  if(page==='home')homeBannerInitialDone=true;
  if(page==='category'){$('categoryLoading').hidden=true;$('categoryPage').setAttribute('aria-busy','false')}
 }
}
main();
if(page==='home'){window.addEventListener('focus',refreshHomeBanners);document.addEventListener('visibilitychange',refreshHomeBanners);window.addEventListener('pageshow',e=>{if(e.persisted)refreshHomeBanners()})}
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
