'use strict';
let data={},user=null,view='products',edit=null,imageList=[],variants=[],timer,productSearch='',productCat='',productLimit=20,orderSearch='',orderFilter='',orderFrom='',orderTo='',offerSearch='',offerFilter='',productStock='',trendingSearch='',trendingFilter='',trendingLimit=30,orderFocus='',slipEditing=false,reviewSearch='',reviewRating='';
const head=(title,action='')=>'<div class="headrow"><h1>'+esc(title)+'</h1>'+action+'</div>';
const button=(text,act,cls='')=>'<button type="button" class="'+cls+'" data-act="'+act+'">'+esc(text)+'</button>';
const field=(label,name,value='',type='text',extra='')=>'<label>'+esc(label)+'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+extra+'></label>';
const select=(label,name,options,value='')=>'<label>'+esc(label)+'<select name="'+name+'">'+options.map(([k,t])=>'<option value="'+esc(k)+'" '+(String(k)===String(value)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
const checkBox=(text,name,checked)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(checked?'checked':'')+'>'+esc(text)+'</label>';
const availability=[['in_stock','Available'],['out_of_stock','Out of stock'],['hidden','Hidden']];
const isTrending=p=>p.trending===true||(p.trending==null&&p.category==='trending');
const inCategory=(p,id)=>!id||(id==='trending'?isTrending(p):p.category===id);
const sortedCategories=()=>[...data.categories].sort((a,b)=>(a.id==='trending'?-1:0)-(b.id==='trending'?-1:0)||a.sort-b.sort);
const categoryOptions=()=>sortedCategories().map(c=>[c.id,c.name]);
const productCategoryOptions=p=>sortedCategories().filter(c=>c.id!=='trending'||p.category==='trending').map(c=>[c.id,c.id==='trending'?c.name+' (legacy category)':c.name]);
const formData=f=>Object.fromEntries(new FormData(f));
const list=(c)=>data[c]||[];
const entity=(c,id)=>list(c).find(x=>x.id===id);
const img=(url,cls='thumb')=>'<img class="'+cls+'" src="'+esc(imageUrl(url))+'" alt="">';
function status(message){$('status').hidden=false;$('status').textContent=message;clearTimeout(timer);timer=setTimeout(()=>$('status').hidden=true,4500)}
async function refresh(){data=await api('/api/admin/data');user=data.user;$('currentUser').textContent=user.name+' · '+user.role}
let orderMutationBusy=false;
const tabs=[['analytics','Analytics'],['products','Products'],['add','Add product'],['trending','Trending Products'],['categories','Categories'],['policies','Product policies'],['offers','Offers'],['banners','Banners'],['reels','Instagram Reels'],['enquiries','Enquiries'],['orders','Orders'],['reviews','Reviews']];
function allowedTabs(){return tabs}
function nav(){ $('nav').innerHTML=allowedTabs().map(([k,t])=>'<button type="button" data-view="'+k+'" class="'+(view===k?'active':'')+'">'+t+'</button>').join('') }
function clearOrderLocation(){const url=new URL(location.href);if(url.searchParams.has('order')){url.searchParams.delete('order');history.replaceState(null,'',url.href)}}
function switchView(v,id=null){if(orderMutationBusy){status('Wait for the order update to finish');return}if(uploadsPending){status('Wait for image uploads to finish');return}if(!allowedTabs().some(([k])=>k===v))return;if(v!==view&&['enquiries','orders'].includes(v)){orderSearch='';orderFilter='';orderFrom='';orderTo=''}orderFocus='';slipEditing=false;clearOrderLocation();view=v;edit=id;nav();render()}
async function open(){await refresh();$('login').hidden=true;$('shell').hidden=false;const ref=new URLSearchParams(location.search).get('order');if(ref){try{focusOrder(ref);return}catch(e){switchView('orders');status(e.message);return}}switchView('products')}
$('loginForm').onsubmit=async e=>{e.preventDefault();try{await api('/api/login','POST',formData(e.target));await open()}catch(e){$('loginError').textContent=e.message}};
$('logout').onclick=async()=>{try{await api('/api/logout','POST')}finally{location.reload()}};
$('nav').onclick=e=>{const b=e.target.closest('[data-view]');if(b)switchView(b.dataset.view)};
function row(p,buttons,imgUrl){return '<div class="row-card">'+(imgUrl?img(imgUrl):'')+'<div class="row-info"><strong>'+esc(p.name||p.text||p.alt||p.label||p.reference||p.username)+'</strong><p>'+esc(p.detail||'')+'</p></div><div class="button-row">'+buttons+'</div></div>'}
function productList(){const root=$('view');root.innerHTML=head('Products',button('Add product','new-product','primary'))+'<div class="controls"><input id="searchProducts" placeholder="Search product, barcode, option or price" type="search"><select id="productCat"><option value="">All categories</option>'+categoryOptions().map(([id,n])=>'<option value="'+esc(id)+'">'+esc(n)+'</option>').join('')+'</select><select id="productStock"><option value="">All availability</option>'+availability.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select>'+button('Refresh','refresh')+'</div><div id="productRows"></div>'+button('Load more','load-more');
$('searchProducts').value=productSearch;$('productCat').value=productCat;$('productStock').value=productStock;const draw=()=>{const q=productSearch.toLowerCase(),rows=data.products.filter(p=>inCategory(p,productCat)&&(!productStock||p.availability===productStock)&&[p.name,p.barcode,p.subcategory,p.keywords,p.price,entity('categories',p.category)?.name,...p.variants.flatMap(v=>[v.color,v.value,v.price])].join(' ').toLowerCase().includes(q));$('productRows').innerHTML=rows.slice(0,productLimit).map(p=>row({name:p.name,detail:(entity('categories',p.category)?.name||'')+' · '+money(p.price)+' · '+p.type+' · '+(p.trackStock?p.type==='simple'?p.stock+' units':p.variants.reduce((n,v)=>n+v.stock,0)+' units':'Manual availability')+' · '+p.availability+(isTrending(p)?' · Trending':'' )},button('Edit','edit-product:'+p.id)+button('Review link','copy-product-review:'+p.id)+button('Delete','delete:products:'+p.id,'danger'),p.images[0])).join('')||'<p>No products.</p>';root.querySelector('[data-act="load-more"]').hidden=rows.length<=productLimit};$('searchProducts').oninput=e=>{productSearch=e.target.value;productLimit=20;draw()};$('productCat').onchange=e=>{productCat=e.target.value;productLimit=20;draw()};$('productStock').onchange=e=>{productStock=e.target.value;productLimit=20;draw()};draw()}
const defaults=()=>({name:'',category:sortedCategories().find(c=>c.id!=='trending')?.id||'',trending:false,subcategory:'',keywords:'',description:'',images:[],price:0,mrp:0,stock:0,trackStock:false,availability:'in_stock',barcode:'',type:'simple',optionTitle:'Option',variants:[],policyIds:[]});
function productForm(){const p=entity('products',edit)||defaults();imageList=[...p.images];variants=p.variants.map(v=>({...v}));$('view').innerHTML=head(p.id?'Edit product':'Add product')+'<form id="productForm"><div class="grid">'+select('Category','category',productCategoryOptions(p),p.category)+field('Subcategory / filter','subcategory',p.subcategory)+field('Product name','name',p.name,'text','required')+field('Search keywords','keywords',p.keywords)+field('Barcode','barcode',p.barcode)+field('YouTube link — What is It','youtubeUrl',p.youtubeId?'https://www.youtube.com/watch?v='+p.youtubeId:'','url','placeholder="https://youtu.be/..."')+select('Availability','availability',availability,p.availability)+checkBox('Show in Trending Products','trending',isTrending(p))+'<label class="full">Description<textarea name="description" rows="3">'+esc(p.description)+'</textarea></label></div><div class="section"><h2>Product images</h2><p class="mini product-image-rule">Required: 750 × 1000 px (3:4 portrait). PNG, JPG or WebP. All product and variant photos must use this exact size. Select multiple files at once or add more later (up to 12).</p><p id="imageCount" class="mini" aria-live="polite"></p><input type="file" id="productImages" accept="image/png,image/jpeg,image/webp" multiple><div id="imageList" class="upload-list"></div></div><div class="section"><h2>Inventory and pricing</h2><div class="grid three">'+select('Product type','type',[['simple','Simple product'],['option','One option (size, ml, pack…)'],['color_option','Colour + option']],p.type)+field('Option title','optionTitle',p.optionTitle)+field('Final price (₹)','price',p.price,'number','min="0" step=".01" required')+field('MRP (₹)','mrp',p.mrp,'number','min="0" step=".01"')+field('Stock quantity','stock',p.stock,'number','min="0" step="1"')+checkBox('Track stock quantity','trackStock',p.trackStock)+'</div><div id="variantBox"><h3>Exact variants</h3><div class="grid three">'+field('Colour / first option','bulkColor','','text')+field('Comma-separated options','bulkValues','','text')+field('Quantity per option','bulkStock',0,'number','min="0"')+'</div><div class="button-row">'+button('Add option group','bulk-add','primary')+button('Add one variant','variant-add')+'</div><div id="variantRows" class="variants"></div></div></div><div class="section"><h2>Product policies</h2><div class="policy-checks">'+data.policies.map(t=>'<label class="check"><input type="checkbox" name="policy" value="'+esc(t.id)+'" '+(p.policyIds.includes(t.id)?'checked':'')+'>'+svg(t.icon)+esc(t.text)+'</label>').join('')+'</div></div><div class="actions"><button class="primary" type="submit">Save product</button>'+button('Cancel','back-products')+'</div></form>';
const f=$('productForm');f.elements.type.onchange=()=>{takeVariants();drawVariants()};$('productImages').onchange=async e=>{const input=e.target,files=[...input.files],errors=[];input.disabled=true;uploadsPending++;try{for(const file of files){if(imageList.length>=12){errors.push('Maximum 12 images');break}try{imageList.push(await upload(file,true));drawImages()}catch(err){errors.push(file.name+': '+err.message)}}if(errors.length)status(errors.join(' | '));else status('Product images ready. Save to apply.')}finally{uploadsPending--;input.value='';input.disabled=false}};drawImages();drawVariants();
f.onsubmit=async e=>{e.preventDefault();takeVariants();const b=formData(f);b.trackStock=f.elements.trackStock.checked;b.trending=f.elements.trending.checked;b.images=imageList;b.policyIds=[...f.querySelectorAll('input[name=policy]:checked')].map(x=>x.value);b.variants=variants;await saveEntity('products',p.id,b,'products')}}
function trendingList(){
 const root=$('view');
 root.innerHTML=head('Trending Products',button('Refresh','refresh'))+'<p class="mini">Select products from any category to show in Trending Products. Their original category, stock and pricing stay unchanged.</p><div class="controls"><input id="trendingSearch" type="search" placeholder="Search products" aria-label="Search products"><select id="trendingFilter" aria-label="Trending status"><option value="">All products</option><option value="selected">In Trending</option><option value="unselected">Not in Trending</option></select></div><p id="trendingCount" class="mini"></p><div id="trendingRows"></div>'+button('Load more','trending-more');
 $('trendingSearch').value=trendingSearch;$('trendingFilter').value=trendingFilter;
 function draw(){
  const q=trendingSearch.trim().toLowerCase(),selected=data.products.filter(isTrending).length;
  const items=data.products.filter(p=>(!trendingFilter||(trendingFilter==='selected'&&isTrending(p))||(trendingFilter==='unselected'&&!isTrending(p)))&&[p.name,p.barcode,p.keywords,entity('categories',p.category)?.name,p.subcategory].join(' ').toLowerCase().includes(q));
  $('trendingCount').textContent=selected+' selected · '+items.length+' matching';
  $('trendingRows').innerHTML=items.slice(0,trendingLimit).map(p=>row({name:p.name,detail:[entity('categories',p.category)?.name,money(p.price),p.availability==='hidden'?'Hidden on storefront':p.availability==='out_of_stock'?'Out of stock':'Available',isTrending(p)?'In Trending':'Not in Trending'].filter(Boolean).join(' · ')},button(isTrending(p)?'Remove from Trending':'Add to Trending','set-trending:'+p.id+':'+(isTrending(p)?'0':'1'),isTrending(p)?'':'primary'),p.images[0])).join('')||'<p>No matching products.</p>';
  root.querySelector('[data-act="trending-more"]').hidden=items.length<=trendingLimit;
 }
 $('trendingSearch').oninput=e=>{trendingSearch=e.target.value;trendingLimit=30;draw()};$('trendingFilter').onchange=e=>{trendingFilter=e.target.value;trendingLimit=30;draw()};draw();
}
function drawImages(){$('imageCount').textContent=imageList.length+' / 12 images';$('imageList').innerHTML=imageList.map((src,i)=>'<div class="upload-card">'+img(src,'')+button('Remove','image-remove:'+i,'danger')+'</div>').join('')}
function takeVariants(){const root=$('variantRows');if(!root||!root.querySelector('.variant-row'))return;variants=[...root.querySelectorAll('.variant-row')].map(r=>{const v=Object.fromEntries([...r.querySelectorAll('input[data-field],select[data-field]')].map(e=>[e.dataset.field,e.value]));return {id:r.dataset.id||'',...v}})}
function drawVariants(){const f=$('productForm'),type=f.elements.type.value; $('variantBox').hidden=type==='simple';if(type==='simple'){$('variantRows').innerHTML='';return}$('variantRows').innerHTML=variants.map((v,i)=>'<div class="variant-row" data-id="'+esc(v.id||'')+'">'+(type==='color_option'?'<label>Colour<input data-field="color" value="'+esc(v.color)+'"></label>':'<input type="hidden" data-field="color" value="'+esc(v.color||'')+'">')+'<label>Option<input data-field="value" value="'+esc(v.value)+'" required></label><label>Price<input data-field="price" type="number" min="0" step=".01" value="'+esc(v.price)+'"></label><label>MRP<input data-field="mrp" type="number" min="0" step=".01" value="'+esc(v.mrp)+'"></label><label>Quantity<input data-field="stock" type="number" min="0" step="1" value="'+esc(v.stock)+'"></label><label>Availability<select data-field="availability">'+availability.map(([k,t])=>'<option value="'+k+'" '+(v.availability===k?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label>Image URL (uploaded photo)<input readonly data-field="image" value="'+esc(v.image||'')+'"></label><label>Variant image (750 × 1000 px)<input type="file" accept="image/png,image/jpeg,image/webp" data-variant-upload="'+i+'"></label>'+(v.image?button('Remove image','variant-image-remove:'+i,'danger'):'')+button('Remove','variant-remove:'+i,'danger')+'</div>').join('');$('variantRows').onchange=async e=>{const i=e.target.dataset.variantUpload;if(i!==undefined&&e.target.files[0]){try{takeVariants();variants[+i].image=await upload(e.target.files[0],true);drawVariants()}catch(err){status(err.message)}finally{e.target.value=''}}}}
function newVariant(value='',color='',stock=0){const f=$('productForm');return{id:'',value,color,price:f.elements.price.value||0,mrp:f.elements.mrp.value||f.elements.price.value||0,stock,availability:'in_stock',image:''}}
let uploadsPending=0;async function upload(file,productImage=false){if(file.size>8*1024*1024)throw Error('Choose an image under 8 MB');if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPG or WebP image');uploadsPending++;let bitmap;try{bitmap=await createImageBitmap(file);if(productImage&&(bitmap.width!==750||bitmap.height!==1000))throw Error('Required 750 × 1000 px; selected '+bitmap.width+' × '+bitmap.height+' px. Resize the image without cropping and try again.');const c=document.createElement('canvas'),scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);let src=c.toDataURL('image/webp',.82);for(let quality=.7;src.length>650000&&quality>=.3;quality-=.1)src=c.toDataURL('image/webp',quality);if(src.length>650000)throw Error('Image too large after compression; resize the original');return (await api('/api/admin/upload','POST',{data:src,purpose:productImage?'product':'general'})).url}finally{bitmap?.close();uploadsPending--}}
async function discardUnusedUpload(src){
 const match=String(src||'').match(/^\/api\/media\/([a-f0-9]{64})$/);
 if(match&&!imageList.includes(src)&&!variants.some(v=>v.image===src))await api('/api/admin/media/'+match[1],'DELETE');
}
let saving=false;async function saveEntity(c,id,body,next=c){if(saving)return;if(uploadsPending){status('Wait for image uploads to finish');return}saving=true;try{await api('/api/admin/'+c+(id?'/'+encodeURIComponent(id):''),id?'PUT':'POST',body);await refresh();switchView(next);status('Saved successfully')}catch(e){status(e.message)}finally{saving=false}}
function uploadField(name,value,label,optional=false){
 return '<div class="photo-field"><label>'+esc(label)+'<input name="'+name+'" value="'+esc(value||'')+'" placeholder="Image URL or upload a photo" '+(optional?'':'required')+'></label><div class="photo-preview" data-preview="'+name+'">'+(value?img(value,'photo-preview-img'):'<span>No photo</span>')+'</div><label class="file-label">'+(optional?'Choose / change photo':'Choose image')+'<input type="file" accept="image/png,image/jpeg,image/webp" data-upload="'+name+'"></label>'+(optional?'<button class="danger" type="button" data-remove-photo="'+name+'">Remove photo</button>':'')+'</div>'
}
function paintPhoto(f,name){
 const preview=f.querySelector('[data-preview="'+name+'"]'),value=f.elements[name]?.value;
 if(preview)preview.innerHTML=value?img(value,'photo-preview-img'):'<span>No photo</span>';
}
function bindUploads(f){
 f.addEventListener('input',e=>{if(e.target.name==='image')paintPhoto(f,'image')});
 f.addEventListener('click',async e=>{const b=e.target.closest('[data-remove-photo]');if(!b)return;if(uploadsPending){status('Wait for the image upload to finish');return}const name=b.dataset.removePhoto,previous=f.elements[name].value;f.elements[name].value='';const file=f.querySelector('[data-upload="'+name+'"]');if(file)file.value='';paintPhoto(f,name);status('Photo removed from form. Save to apply.');try{await discardUnusedUpload(previous)}catch(err){status(err.message)}});
 f.addEventListener('change',async e=>{const name=e.target.dataset.upload,file=e.target.files?.[0];if(!name||!file)return;
 try{const previous=f.elements[name].value,url=await upload(file);if(!f.isConnected){await discardUnusedUpload(url);return}f.elements[name].value=url;if(previous!==url)await discardUnusedUpload(previous);paintPhoto(f,name);status('Photo ready. Save to apply.')}catch(e){status(e.message)}finally{e.target.value=''}
 });
}
function localDate(s){if(!s)return '';const d=new Date(s);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function offerState(o){return !o.active?'Hidden':o.start&&Date.parse(o.start)>Date.now()?'Scheduled':o.until&&Date.parse(o.until)<=Date.now()?'Expired':'Active'}
function collectionForm(c){let p=entity(c,edit)||{};let title={categories:'Categories',policies:'Product policies',banners:'Promotional banners',reels:'Instagram Reels',offers:'Offers'}[c],fields='';
if(c==='categories')fields=field('Category name','name',p.name,'text','required')+field('Mini description','description',p.description)+uploadField('image',p.image,'Category photo (square recommended)',true)+(p.id==='trending'?'<p class="mini">Trending Products is pinned first.</p>':field('Sort order','sort',p.sort??0,'number','min="0"'))+checkBox('Show category','active',p.active!==false);
if(c==='policies')fields=select('SVG icon','icon',policyIcons.map(v=>[v,v]),p.icon||'shield')+'<div id="previewIcon">'+svg(p.icon||'shield')+'</div><label class="full">Policy text<textarea name="text" required rows="2">'+esc(p.text||'')+'</textarea></label>';
if(c==='banners')fields=field('Banner description / alt text','alt',p.alt,'text','required')+uploadField('image',p.image,'Banner image')+field('Redirect link (optional)','link',p.link)+field('Sort order','sort',p.sort??0,'number','min="0"')+checkBox('Show banner','active',p.active!==false);
if(c==='reels')fields=field('Instagram Reel link','url',p.url,'url','required placeholder="https://www.instagram.com/reel/…"')+field('Title (optional)','title',p.title,'text','maxlength="100"')+uploadField('image',p.image,'Cover photo (optional, portrait 9:16 recommended)',true)+field('Sort order','sort',p.sort??0,'number','min="0" step="1"')+checkBox('Show on homepage','active',p.active!==false);
if(c==='offers')fields=select('Product','productId',data.products.map(p=>[p.id,p.name]),p.productId||data.products[0]?.id)+select('Exact variant (optional)','variantId',[['','All options']],p.variantId)+field('Offer price (₹)','price',p.price??0,'number','min="0" step=".01" required')+field('Offer label','label',p.label)+field('Starts (optional)','start',localDate(p.start),'datetime-local')+field('Valid until (optional)','until',localDate(p.until),'datetime-local')+checkBox('Show offer','active',p.active!==false);
$('view').innerHTML=head(title)+(c==='banners'?'<div class="section default-banner-preview"><img src="'+esc(imageUrl('assets/gp-default-banner.png'))+'" alt="GPSTORE default banner"><p>The default GP banner fills empty slots only. Desktop places the first three active banners in the centre, left and right in sort order; more banners can be swiped into view. Mobile shows only active banners when at least one exists.</p></div>':'')+'<form id="collectionForm" class="section"><h2>'+(p.id?'Edit':'Add')+'</h2>'+(c==='reels'?'<p class="mini">Paste a public Instagram Reel link (instagram.com/reel/… or instagram.com/p/…). Add a cover photo if Instagram embedding is unavailable or you want a custom preview.</p>':'')+(c==='offers'?'<div class="controls"><input id="offerProductSearch" type="search" placeholder="Find a product to offer" aria-label="Filter products for offer"></div>':'')+'<div class="grid">'+fields+'</div><div class="actions"><button class="primary">Save</button>'+button('Reset','reset-collection')+'</div></form>'+(c==='offers'?'<div class="controls"><input id="offerSearch" type="search" placeholder="Search offers"><select id="offerStatus"><option value="">All statuses</option><option>Active</option><option>Scheduled</option><option>Expired</option><option>Hidden</option></select></div>':'')+'<div id="collectionRows"></div>';
function draw(){let items=c==='categories'?sortedCategories():list(c);if(c==='reels')items=[...items].sort((a,b)=>a.sort-b.sort);if(c==='offers'){const q=offerSearch.toLowerCase().trim();items=items.filter(x=>(!offerFilter||offerState(x)===offerFilter)&&[entity('products',x.productId)?.name,x.label,x.price].join(' ').toLowerCase().includes(q))} $('collectionRows').innerHTML=items.map(x=>{const name=c==='offers'?entity('products',x.productId)?.name||'Deleted product':x.name||x.text||x.alt||x.title||x.url;const v=c==='offers'?entity('products',x.productId)?.variants.find(v=>v.id===x.variantId):null;return row({name,detail:c==='offers'?[x.label,money(x.price),v?[v.color,v.value].filter(Boolean).join(' / '):'All options',offerState(x),x.start?'Starts '+new Date(x.start).toLocaleString():'',x.until?'Ends '+new Date(x.until).toLocaleString():''].filter(Boolean).join(' · '):c==='policies'?'SVG: '+x.icon:(x.active!==false?'Visible':'Hidden')+(x.id==='trending'&&c==='categories'?' · Pinned first':' · Position '+x.sort)+(c==='reels'?' · '+x.url:'')},(c==='categories'?button('Edit category','edit-collection:'+x.id)+button(x.image?'Change photo':'Add photo','category-photo:'+x.id)+(x.id==='trending'?'':button('Delete category','delete:'+c+':'+x.id,'danger')):button('Edit','edit-collection:'+x.id)+button('Delete','delete:'+c+':'+x.id,'danger')),x.image)}).join('')||'<p>No matching items.</p>'}
if(c==='offers'){$('offerSearch').value=offerSearch;$('offerStatus').value=offerFilter;$('offerSearch').oninput=e=>{offerSearch=e.target.value;draw()};$('offerStatus').onchange=e=>{offerFilter=e.target.value;draw()}} draw();
const f=$('collectionForm');bindUploads(f);if(c==='policies')f.elements.icon.onchange=()=>{$('previewIcon').innerHTML=svg(f.elements.icon.value)};if(c==='offers'){function variants(){const item=entity('products',f.elements.productId.value);f.elements.variantId.innerHTML='<option value="">All options</option>'+(item?.variants||[]).map(v=>'<option value="'+esc(v.id)+'">'+esc([v.color,v.value].filter(Boolean).join(' / '))+'</option>').join('');f.elements.variantId.value=p.variantId||''}f.elements.productId.onchange=()=>{variants();f.elements.variantId.value=''};variants();
$('offerProductSearch').oninput=e=>{const select=f.elements.productId,current=select.value,q=e.target.value.trim().toLowerCase();const matches=data.products.filter(x=>[x.name,x.barcode,x.keywords].join(' ').toLowerCase().includes(q));select.innerHTML=matches.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');if(matches.some(x=>x.id===current))select.value=current;variants()};}
f.onsubmit=e=>{e.preventDefault();const b=formData(f);if(f.elements.active)b.active=f.elements.active.checked;if(c==='offers'){if(b.until)b.until=new Date(b.until).toISOString();if(b.start)b.start=new Date(b.start).toISOString();}saveEntity(c,p.id,b,c)}}
function focusOrder(value,editing=false){
 let q=String(value||'').trim();
 const ref=q.match(/GP-[A-F0-9]{12}/i);if(ref)q=ref[0];
 const o=data.orders.find(o=>o.reference.toUpperCase()===q.toUpperCase()||o.id===q);
 if(!o)throw Error('Order not found. Scan a GPSTORE label or enter its GP reference.');
 if(view!==o.orderSection){orderSearch='';orderFilter='';orderFrom='';orderTo=''}orderFocus=o.id;slipEditing=editing;view=o.orderSection;edit=null;
 const url=new URL(location.href);url.searchParams.set('order',o.reference);history.replaceState(null,'',url.href);nav();render();
}
function slipRateMarkup(original,final){return Number(final)!==Number(original)?'<del class="slip-old-rate">'+money(original)+'</del> <strong class="slip-new-rate">'+money(final)+'</strong>':'<strong>'+money(original)+'</strong>'}
function shippingAddress(c){return [c.address,c.city,c.state,c.pin].filter(Boolean).join(', ')}
async function copyProductReviewLink(p){
 const invite=await api('/api/admin/products/'+encodeURIComponent(p.id)+'/review-invite','POST',{});
 const link=new URL('/review.html#'+new URLSearchParams({item:p.id,token:invite.token}),location.origin).href;
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(link);status('Single-use product review link copied');return}catch{}}
 const dialog=document.createElement('dialog');dialog.className='admin-link-dialog';dialog.innerHTML='<h2>Product review link</h2><p>Share this single-use link with one customer. Generate another link for your next customer.</p><input aria-label="Review link" readonly><button type="button">Close</button>';
 document.body.append(dialog);const input=dialog.querySelector('input');input.value=link;dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();input.select();
}
function ratingStars(rating){return '<span class="admin-rating" role="img" aria-label="'+esc(rating)+' out of 5 stars">'+Array.from({length:5},(_,i)=>'<span class="'+(i<rating?'filled':'')+'">'+svg('star')+'</span>').join('')+'</span>'}
function customerMessages(){
 const endpoint='product-reviews',title='Product reviews';
 $('view').innerHTML=head(title,button('Refresh','refresh'))+'<div class="controls"><input id="messageSearch" type="search" placeholder="Search product, name or review"><select id="messageRating" aria-label="Rating"><option value="">All ratings</option>'+[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+' '+(n===1?'star':'stars')+'</option>').join('')+'</select></div><div id="messageRows" aria-live="polite"></div><button id="messageMore" type="button" hidden>Load more</button>';
 const root=$('messageRows'),more=$('messageMore'),search=$('messageSearch'),rating=$('messageRating');let generation=0,next=0,debounce;
 const markup=r=>'<article class="admin-review-card"><div class="review-card-head"><div><strong>'+esc(r.productName)+'</strong>'+'<p>'+esc(r.productId)+'</p>'+'</div><div class="rating-block">'+ratingStars(r.rating)+'<span>'+r.rating+'/5</span></div></div><p class="admin-review-text">'+esc(r.description)+'</p>'+(r.image?'<a href="'+esc(imageUrl(r.image))+'" target="_blank" rel="noopener"><img class="admin-review-photo" src="'+esc(imageUrl(r.image))+'" alt="Customer review photo"></a>':'')+'<div class="review-customer"><div><small>Customer</small><strong>'+esc(r.name)+'</strong></div><div><small>Submitted</small><span>'+esc(new Date(r.createdAt).toLocaleString('en-IN'))+'</span>'+'<span>'+(r.hidden?'Hidden from product page':'Published')+'</span>'+'</div></div><div class="button-row">' +button(r.hidden?'Restore review':'Hide review','moderate-review:'+r.id+':'+(r.hidden?'show':'hide'))+button('Delete','delete-message:'+endpoint+':'+r.id,'danger')+'</div></article>';
 async function load(reset=false){
  if(reset){generation++;next=0;root.innerHTML='<p>Loading…</p>'}if(next===null)return;
  const gen=generation,offset=next;more.disabled=true;
  try{const response=await api('/api/admin/'+endpoint+'?'+new URLSearchParams({q:search.value,rating:rating.value,offset:String(offset)}));if(!root.isConnected||gen!==generation)return;if(offset===0)root.innerHTML='';root.insertAdjacentHTML('beforeend',response.items.map(markup).join(''));if(!root.children.length)root.innerHTML='<p class="mini">No matching entries.</p>';next=response.next;more.hidden=next===null}
  catch(e){if(root.isConnected&&gen===generation){root.textContent=e.message;more.hidden=false}}finally{if(gen===generation)more.disabled=false}
 }
 search.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(()=>load(true),200)};rating.onchange=()=>load(true);more.onclick=()=>load();load(true);
}
const orderStatusNames={pending:'New enquiry',confirmed:'Confirmed',packed:'Packed',shipped:'Shipped',delivered:'Delivered',cancelled:'Cancelled',returned:'Returned'};
const orderActionNames={confirmed:'Confirm order',packed:'Mark packed',shipped:'Mark shipped',delivered:'Mark delivered',cancelled:'Cancel order',returned:'Mark returned'};
function canTrackOrder(o){return o.canTrack===true}
function askRestock(o,next){
 return new Promise(resolve=>{
  const returned=next==='returned',dialog=document.createElement('dialog');
  dialog.className='admin-link-dialog return-dialog';
  dialog.setAttribute('aria-label',returned?'Mark order returned':'Cancel shipped order');
  dialog.innerHTML='<form method="dialog"><h2>'+(returned?'Mark order returned':'Cancel shipped order')+'</h2><p><strong>'+esc(o.reference)+'</strong></p><p>'+(returned?'This records a completed return. Any delivered sales from this order will be removed from analytics. No payment refund is processed automatically.':'This cancels the shipment in GPSTORE. Contact the courier separately if needed.')+'</p><label class="check return-check"><input type="checkbox" name="restock"> Restore stock only if the items have physically returned in saleable condition.</label><div class="button-row"><button type="submit" value="cancel">Go back</button><button type="submit" value="apply" class="danger">'+(returned?'Mark returned':'Cancel order')+'</button></div></form>';
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{const choice=dialog.returnValue==='apply'?{restock:dialog.querySelector('[name=restock]').checked}:null;dialog.remove();resolve(choice)},{once:true});
  dialog.showModal();
 });
}
async function updateOrderStatus(o,next){
 if(orderMutationBusy)return;
 orderMutationBusy=true;
 try{
  let payload={status:next};
  if(next==='returned'||(next==='cancelled'&&o.status==='shipped')){
   const choice=await askRestock(o,next);if(!choice)return;payload={...payload,...choice};
  }else{
   const message=next==='confirmed'?'Confirm this enquiry and move it to Orders?':next==='cancelled'?'Cancel this '+(o.status==='pending'?'enquiry?':'order and release its reserved stock?'):'Mark this order as '+orderStatusNames[next].toLowerCase()+'?';
   if(!confirm(message))return;
  }
  await api('/api/admin/orders/'+encodeURIComponent(o.id),'PATCH',payload);
  await refresh();
  // A confirmed enquiry leaves Enquiries immediately and opens its own
  // detail card under Orders, with the next action and tracking link.
  if(next==='confirmed'){orderFilter='';orderSearch='';orderFrom='';orderTo='';focusOrder(o.id);status('Order confirmed and moved to Orders.')}
  else{render();status(next==='returned'?'Order returned. Sales analytics updated.':next==='cancelled'?'Order cancelled. Sales analytics updated.':'Order marked '+orderStatusNames[next].toLowerCase()+'.')}
 }finally{orderMutationBusy=false}
}
async function deleteOrder(o){
 if(orderMutationBusy)return;
 if(!confirm('Permanently delete this '+(o.orderSection==='enquiries'?'enquiry':'order')+'? Its record, tracking access and any sales or return totals will be removed. This cannot be undone.'))return;
 orderMutationBusy=true;
 try{await api('/api/admin/orders/'+encodeURIComponent(o.id),'DELETE');await refresh();render();status('Deleted. Sales analytics updated.')}
 finally{orderMutationBusy=false}
}
async function showTrackingLink(o){
 const issued=await api('/api/admin/orders/'+encodeURIComponent(o.id)+'/tracking-link','POST',{});
 const link=new URL('/tracking.html#'+new URLSearchParams({id:issued.id,token:issued.token}),location.origin).href;
 const phone=GPLabels.recipient(o).phone.replace(/\D/g,'');
 const target=phone.length===10?'91'+phone:phone;
 const message='GPSTORE — Track your order '+o.reference+'\n'+link;
 const dialog=document.createElement('dialog');
 dialog.className='admin-link-dialog tracking-link-dialog';
 dialog.setAttribute('aria-label','Order tracking link');
 dialog.innerHTML='<div class="headrow"><h2>Order tracking link</h2><button type="button" data-track-close aria-label="Close">×</button></div><p><strong>'+esc(o.reference)+'</strong></p><p>Send this private link to your customer. It shows the latest order status and ordered items.</p><label>Tracking URL<input aria-label="Tracking URL" readonly></label><div class="button-row"><button class="primary" type="button" data-track-copy>Copy link</button><a class="contact-whatsapp" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" href="'+esc('https://wa.me/'+target+'?text='+encodeURIComponent(message))+'">Share on WhatsApp</a><a class="tracking-preview" target="_blank" rel="noopener noreferrer" href="'+esc(link)+'">Open tracking page</a></div><p class="mini" role="status" data-track-status></p>';
 document.body.append(dialog);
 const input=dialog.querySelector('input'),feedback=dialog.querySelector('[data-track-status]');
 input.value=link;
 dialog.querySelector('[data-track-close]').onclick=()=>dialog.close();
 dialog.querySelector('[data-track-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(link);feedback.textContent='Tracking link copied.'}catch{input.focus();input.select();feedback.textContent='Select and copy the link above.'}};
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
}
function orderCard(o,detail=false){
 const c=GPLabels.recipient(o),original=o.customer,statusText=orderStatusNames[o.status]||o.status;
 const reference=detail?'<strong>'+esc(o.reference)+'</strong>':button(o.reference,'open-order:'+o.id,'order-reference');
 const phone=c.phone.startsWith('+')?c.phone.slice(1):'91'+c.phone;const final=GPLabels.slipAmount(o);
 return '<article class="order-card"><div class="headrow">'+reference+'<span class="status-tag order-status-'+esc(o.status)+'">'+esc(statusText)+'</span></div><p>'+esc(new Date(o.createdAt).toLocaleString())+' · Order amount '+slipRateMarkup(o.total,final)+'</p><div class="enquiry-address"><strong>'+esc(c.name)+'</strong><br>'+esc(c.phone)+'<br>'+esc(shippingAddress(c))+(original.note?'<p>Note: '+esc(original.note)+'</p>':'')+(o.shipping?'<p class="mini">Shipping details edited · '+esc(new Date(o.shippingUpdatedAt).toLocaleString())+'</p>':'')+'</div>'+(detail&&o.shipping?'<details class="original-enquiry"><summary>Original customer details</summary><p>'+esc(original.name)+' · '+esc(original.phone)+'<br>'+esc(shippingAddress(original))+'</p></details>':'')+o.lines.map(l=>row({name:l.name,detail:[l.option,'Qty '+l.qty,'Unit '+money(l.price),'Subtotal '+money(l.subtotal)].filter(Boolean).join(' · ')},'')).join('')+'<div class="button-row slip-actions">'+button('Download slip','download-slip:'+o.id,'primary')+button('Edit slip','edit-slip:'+o.id)+(canTrackOrder(o)?button('Tracking link','tracking-link:'+o.id,'tracking-link-btn'):'')+'</div><div class="button-row order-status-actions"><a class="contact-whatsapp" target="_blank" rel="noopener noreferrer" href="https://wa.me/'+esc(phone)+'">Message customer</a>'+(o.nextStatuses||[]).map(v=>button(v==='cancelled'&&o.orderSection==='enquiries'?'Cancel enquiry':orderActionNames[v],'order-status:'+o.id+':'+v,['cancelled','returned'].includes(v)?'danger':'primary')).join('')+(o.canDelete?button(o.orderSection==='enquiries'?'Delete enquiry':'Delete order','delete-order:'+o.id,'danger'):'')+'</div></article>';
}
function orderDetails(o){
 $('view').innerHTML=head(o.orderSection==='enquiries'?'Enquiry details':'Order details',button(o.orderSection==='enquiries'?'Back to enquiries':'Back to orders','back-order-list'))+orderCard(o,true)+(slipEditing?'<form id="slipForm" class="section"><h2>Edit shipping slip</h2><p class="mini">Edit the recipient and final amount printed on the label. The original item prices, enquiry total and tracking reference stay unchanged.</p><div class="grid">'+field('Recipient name','name',GPLabels.recipient(o).name,'text','required maxlength="120"')+field('Phone','phone',GPLabels.recipient(o).phone,'tel','required maxlength="20"')+'<label class="full">Delivery address<textarea name="address" required maxlength="500" rows="3">'+esc(GPLabels.recipient(o).address)+'</textarea></label>'+field('Town / city','city',GPLabels.recipient(o).city,'text','required maxlength="100"')+field('State','state',GPLabels.recipient(o).state,'text','required maxlength="100"')+field('PIN code','pin',GPLabels.recipient(o).pin,'text','required inputmode="numeric" pattern="[0-9]{6}" maxlength="6"')+field('Final slip amount (₹)','slipAmount',GPLabels.slipAmount(o),'number','required min="0" max="100000000" step="0.01"')+'<div class="slip-rate-preview" aria-live="polite" id="slipRatePreview">'+slipRateMarkup(o.total,GPLabels.slipAmount(o))+'</div></div><div class="actions"><button class="primary" type="submit" value="save">Save changes</button><button type="submit" value="download">Save &amp; Download</button>'+button('Cancel','cancel-slip')+'</div></form>':'');
 if(!slipEditing)return;
 const f=$('slipForm');f.elements.slipAmount.oninput=()=>{if(f.elements.slipAmount.value!==''&&f.elements.slipAmount.validity.valid)$('slipRatePreview').innerHTML=slipRateMarkup(o.total,Number(f.elements.slipAmount.value));else $('slipRatePreview').textContent='Enter a valid amount';};f.onsubmit=async e=>{e.preventDefault();const download=e.submitter?.value==='download',buttons=[...f.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);let saved=false;
 try{await api('/api/admin/orders/'+encodeURIComponent(o.id)+'/slip','PATCH',formData(f));saved=true;await refresh();slipEditing=false;render();if(download){await GPLabels.downloadSlip(entity('orders',o.id));status('Shipping slip saved and downloaded')}else status('Shipping slip updated')}
 catch(err){status((saved?'Shipping details saved. ':'')+err.message)}finally{buttons.forEach(b=>b.disabled=false)}};
}
function orders(){
 if(orderFocus){const o=entity('orders',orderFocus);if(o){orderDetails(o);return}orderFocus='';slipEditing=false;clearOrderLocation()}
 const enquiries=view==='enquiries',title=enquiries?'Enquiries':'Orders';
 const statuses=enquiries?['pending','cancelled']:['confirmed','packed','shipped','delivered','returned','cancelled'];
 const sorted=data.orders.filter(o=>o.orderSection===view).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 if(!statuses.includes(orderFilter))orderFilter='';
 const stats=statuses.map(key=>[orderStatusNames[key],sorted.filter(o=>o.status===key).length,key]);
 $('view').innerHTML=head(title,button('Refresh','refresh'))+
  '<form id="scanOrderForm" class="scan-order"><label for="scanOrderInput">Scan barcode or enter order reference</label><div><input id="scanOrderInput" type="search" autocomplete="off" placeholder="GP-XXXXXXXXXXXX" required><button class="primary" type="submit">Find order</button></div></form>'+
  '<div class="stat-grid order-stat-grid">'+stats.map(([k,v,key])=>'<button type="button" class="stat order-filter-stat" data-act="filter-order:'+key+'" aria-pressed="'+(orderFilter===key)+'"><small>'+esc(k)+'</small><strong>'+v+'</strong></button>').join('')+'</div>'+
  '<div class="controls order-controls"><label>Search<input id="orderSearch" type="search" placeholder="Name, phone, reference or item"></label><label>Status<select id="orderFilter" aria-label="Filter by order status"><option value="">All statuses</option>'+statuses.map(v=>'<option value="'+v+'">'+orderStatusNames[v]+'</option>').join('')+'</select></label><label>From<input type="date" id="orderFrom"></label><label>To<input type="date" id="orderTo"></label></div><div id="orderRows"></div>';
 $('scanOrderForm').onsubmit=async e=>{e.preventDefault();const ref=$('scanOrderInput').value;try{await refresh();focusOrder(ref)}catch(err){status(err.message);$('scanOrderInput')?.focus()}};
 $('orderFrom').value=orderFrom;$('orderTo').value=orderTo;$('orderFilter').value=orderFilter;$('orderSearch').value=orderSearch;
 const draw=()=>{
  document.querySelectorAll('.order-filter-stat').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.act==='filter-order:'+orderFilter)));
  $('orderRows').innerHTML=sorted.filter(o=>{const c=GPLabels.recipient(o),original=o.customer;return(!orderFilter||o.status===orderFilter)&&(!orderFrom||o.createdAt.slice(0,10)>=orderFrom)&&(!orderTo||o.createdAt.slice(0,10)<=orderTo)&&[o.reference,c.name,c.phone,shippingAddress(c),original.name,original.phone,shippingAddress(original),...o.lines.map(l=>l.name)].join(' ').toLowerCase().includes(orderSearch.trim().toLowerCase())}).map(o=>orderCard(o)).join('')||'<p>No matching '+(enquiries?'enquiries':'orders')+'.</p>';
 };
 $('orderFilter').onchange=e=>{orderFilter=e.target.value;draw()};$('orderFrom').onchange=e=>{orderFrom=e.target.value;draw()};$('orderTo').onchange=e=>{orderTo=e.target.value;draw()};$('orderSearch').oninput=e=>{orderSearch=e.target.value;draw()};draw();
}
function render(){if(view==='analytics')salesAnalytics();else if(view==='products')productList();else if(view==='add')productForm();else if(view==='trending')trendingList();else if(['categories','policies','offers','banners','reels'].includes(view))collectionForm(view);else if(['enquiries','orders'].includes(view))orders();else if(view==='reviews')customerMessages()}
$('view').onclick=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const [act,a,c]=b.dataset.act.split(':');if(orderMutationBusy){status('Wait for the order update to finish');return}try{
if(act==='refresh'){await refresh();render()}
if(act==='refresh-analytics')salesAnalytics();
if(act==='new-product')switchView('add')
if(act==='edit-product')switchView('add',a)
if(act==='back-products')switchView('products')
if(act==='open-order')focusOrder(a)
if(act==='tracking-link'){const o=entity('orders',a);if(!o)throw Error('Enquiry not found');b.disabled=true;try{await showTrackingLink(o)}finally{b.disabled=false}}
if(act==='back-order-list')switchView(view)
if(act==='filter-order'){orderFilter=orderFilter===a?'':a;render()}
if(act==='copy-product-review'){const p=entity('products',a);if(!p)throw Error('Product not found');await copyProductReviewLink(p)}
if(act==='moderate-review'){await api('/api/admin/product-reviews/'+encodeURIComponent(a),'PATCH',{hidden:c==='hide'});render();status(c==='hide'?'Review hidden':'Review restored')}
if(act==='delete-message'&&confirm('Permanently delete this entry?')){await api('/api/admin/'+a+'/'+encodeURIComponent(c),'DELETE');render();status('Deleted')}
if(act==='edit-slip'){focusOrder(a,true);$('slipForm')?.scrollIntoView({block:'start',behavior:'smooth'})}
if(act==='cancel-slip'){slipEditing=false;render()}
if(act==='download-slip'){const o=entity('orders',a);if(!o)throw Error('Enquiry not found');b.disabled=true;try{await GPLabels.downloadSlip(o);status('Shipping slip downloaded')}finally{b.disabled=false}}
if(act==='load-more'){productLimit+=20;productList()}
if(act==='trending-more'){trendingLimit+=30;trendingList()}
if(act==='set-trending'){b.disabled=true;try{await api('/api/admin/products/'+encodeURIComponent(a)+'/trending','PATCH',{trending:c==='1'});await refresh();render();status(c==='1'?'Added to Trending Products':'Removed from Trending Products')}finally{b.disabled=false}}
if(act==='image-remove'){const src=imageList[+a];imageList.splice(+a,1);drawImages();await discardUnusedUpload(src)}
if(act==='variant-add'){takeVariants();variants.push(newVariant());drawVariants()}
if(act==='variant-image-remove'){takeVariants();const src=variants[+a]?.image;if(variants[+a])variants[+a].image='';drawVariants();await discardUnusedUpload(src)}
if(act==='variant-remove'){takeVariants();const src=variants[+a]?.image;variants.splice(+a,1);drawVariants();await discardUnusedUpload(src)}
if(act==='bulk-add'){takeVariants();const f=$('productForm'),vals=f.elements.bulkValues.value.split(',').map(s=>s.trim()).filter(Boolean);if(!vals.length)throw Error('Enter option values first');for(const v of vals)variants.push(newVariant(v,f.elements.bulkColor.value,f.elements.bulkStock.value));f.elements.bulkValues.value='';drawVariants()}
if(act==='edit-collection'){edit=a;render()}
if(act==='category-photo'){edit=a;render();const file=$('collectionForm')?.querySelector('[data-upload="image"]');if(file){file.scrollIntoView({block:'center'});file.focus()}}
if(act==='reset-collection'){edit=null;render()}
if(act==='delete'&&confirm(a==='categories'?'Delete this category? Products must be moved first.':'Delete this item?')){await api('/api/admin/'+a+'/'+c,'DELETE');await refresh();edit=null;render();status('Deleted from server')}
if(act==='delete-order'||act==='order-status'){const o=entity('orders',a);if(!o)throw Error('Order not found');if(orderMutationBusy)return;b.disabled=true;try{if(act==='delete-order')await deleteOrder(o);else await updateOrderStatus(o,c)}finally{b.disabled=false}}
}catch(e){status(e.message)}};
api('/api/me').then(open).catch(()=>{});
