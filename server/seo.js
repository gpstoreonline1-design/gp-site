import {publicStore} from './logic.js';
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=v=>String(v||'').replace(/\s+/g,' ').trim();
const summary=(v,fallback)=>clean(v||fallback).slice(0,160);
const jsonScript=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
const productPath=id=>'/product?item='+encodeURIComponent(id);
const categoryPath=id=>'/category?category='+encodeURIComponent(id);
function originFor(request,env){try{const u=new URL(env.SITE_URL||request.url);return u.protocol==='https:'||u.protocol==='http:'?u.origin:new URL(request.url).origin}catch{return new URL(request.url).origin}}
const absolute=(path,origin)=>{try{const u=new URL(path,origin+'/');return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}};
const safeImage=(value,origin)=>/^(?:assets\/[\w.-]+|\/api\/media\/[a-f0-9]{64}|https:\/\/[^\s"'<>]+)$/.test(value||'')?absolute(value,origin):'';
async function catalog(db){
 const sections=['categories','products','policies','banners','offers'];
 const result=await db.prepare("SELECT section,data FROM records WHERE section IN ('categories','products','policies','banners','offers')").all();
 const state=Object.fromEntries(sections.map(s=>[s,[]]));
 for(const r of result.results)state[r.section].push(JSON.parse(r.data));
 return publicStore(state);
}
const available=(p,v)=>p.availability==='in_stock'&&(p.type==='simple'||v?.availability==='in_stock')&&(!p.trackStock||(v||p).stock>0);
function offerFor(p,url){
 const values=p.type==='simple'?[{price:p.price,availability:available(p,null)}]:p.variants.filter(v=>v.availability!=='hidden').map(v=>({price:v.price,availability:available(p,v)}));
 const valid=values.filter(v=>Number.isFinite(Number(v.price))&&Number(v.price)>=0);
 if(!valid.length)return null;
 const active=valid.filter(v=>v.availability),chosen=active.length?active:valid,price=Math.min(...chosen.map(v=>Number(v.price)));
 return {'@type':'Offer',url,priceCurrency:'INR',price,availability:'https://schema.org/'+(active.length?'InStock':'OutOfStock'),seller:{'@type':'Organization',name:'GPSTORE'}};
}
function productCards(rows,origin){return rows.slice(0,60).map((p,i)=>{const url=productPath(p.id),img=safeImage(p.images?.[0],origin);return '<article class="product"><a class="product-image" href="'+escapeHtml(url)+'">'+(img?'<img src="'+escapeHtml(img)+'" alt="'+escapeHtml(p.name)+'" width="750" height="1000" loading="'+(i===0?'eager':'lazy')+'" decoding="async" fetchpriority="'+(i===0?'high':'low')+'" draggable="false">':'')+'</a><a class="product-name" href="'+escapeHtml(url)+'"><h3>'+escapeHtml(p.name)+'</h3></a><p>'+escapeHtml(clean(p.description).slice(0,120))+'</p></article>'}).join('')||'<p>No products available.</p>'}
function categoriesHtml(rows,origin){return rows.map(c=>'<a class="category" href="'+escapeHtml(categoryPath(c.id))+'"><span class="category-media">'+(safeImage(c.image,origin)?'<img class="category-image" src="'+escapeHtml(safeImage(c.image,origin))+'" alt="'+escapeHtml(c.name)+'" loading="lazy" decoding="async" draggable="false">':'<span class="category-image category-placeholder" aria-hidden="true"></span>')+'</span><span class="category-label"><span>'+escapeHtml(c.name)+'</span><span class="category-arrow" aria-hidden="true">↗</span></span></a>').join('')}
function breadcrumb(origin,items){return {'@type':'BreadcrumbList',itemListElement:items.map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:absolute(path,origin)}))}}
const publicPaths=['/','/catalog','/offers'];
function routeName(path){return path==='/'?'home':path.replace(/^\//,'').replace(/\.html$/,'').replace(/^index$/,'home')}
function metadata({title,description,canonical,image,graph,noindex=false,type='website'}){
 const a=escapeHtml;
 return '<link rel="canonical" href="'+a(canonical)+'"><meta name="robots" content="'+(noindex?'noindex,follow':'index,follow,max-image-preview:large')+'"><meta property="og:site_name" content="GPSTORE"><meta property="og:type" content="'+type+'"><meta property="og:title" content="'+a(title)+'"><meta property="og:description" content="'+a(description)+'"><meta property="og:url" content="'+a(canonical)+'">'+(image?'<meta property="og:image" content="'+a(image)+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'+a(image)+'">':'<meta name="twitter:card" content="summary">')+'<meta name="twitter:title" content="'+a(title)+'"><meta name="twitter:description" content="'+a(description)+'">'+(graph.length?'<script type="application/ld+json">'+jsonScript({'@context':'https://schema.org','@graph':graph})+'</script>':'');
}
export async function seoResponse(context){
 const req=context.request,url=new URL(req.url),origin=originFor(req,context.env),route=routeName(url.pathname),db=context.env.DB;
 if(url.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /admin\nDisallow: /api/\nAllow: /api/media/\nSitemap: '+origin+'/sitemap.xml\n',{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-cache'}});
 if(url.pathname==='/sitemap.xml'){
  try{if(!db)throw Error('DB unavailable');const data=await catalog(db);
   const paths=[...publicPaths,...data.categories.map(c=>categoryPath(c.id)),...data.products.map(p=>productPath(p.id))];
   const body='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...new Set(paths)].map(path=>'<url><loc>'+escapeHtml(absolute(path,origin))+'</loc></url>').join('')+'</urlset>';
   return new Response(body,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-cache'}});
  }catch{return new Response('Sitemap temporarily unavailable',{status:503,headers:{'Content-Type':'text/plain','Retry-After':'60'}})}
 }
 const response=await context.next();
 if(req.method!=='GET'||!response.ok||!response.headers.get('Content-Type')?.includes('text/html')||!['home','catalog','category','product','offers'].includes(route))return response;
 const org={'@type':'Organization','@id':origin+'/#organization',name:'GPSTORE',url:origin+'/',logo:origin+'/assets/app-icon-512.png',sameAs:['https://www.instagram.com/gpstore.in/'],founder:[{'@type':'Person',name:'Sreedev'},{'@type':'Person',name:'Devarsh'}]};
 let title='GPSTORE | Gadgets, Trending Products, Toys & Gifts',description='Shop gadgets, trending products, educational toys and gifts at GPSTORE. Meet GPSTORE founders Sreedev and Devarsh.',canonical=origin+'/',image=origin+'/assets/gp-default-banner.png',graph=[org,{'@type':'WebSite','@id':origin+'/#website',name:'GPSTORE',url:origin+'/',publisher:{'@id':org['@id']}}],noindex=false,type='website',productHtml=null,categoryHtml=null,cards=null,categoryHeading=null,status=response.status;
 try{
  if(!db)throw Error('DB unavailable');const data=await catalog(db);
  if(route==='home'||route==='catalog')categoryHtml=categoriesHtml(data.categories,origin);
  if(route==='catalog'||route==='offers'){
   canonical=origin+'/'+route;title=(route==='offers'?'Product Offers':'Shop All Products')+' | GPSTORE';description=route==='offers'?'Discover current GPSTORE offers on gadgets, toys, gifts and trending finds.':'Browse all GPSTORE products, categories, gadgets, educational toys and gifts.';
   const catId=url.searchParams.get('category')||url.searchParams.get('cat');
   noindex=route==='catalog'&&(url.searchParams.has('q')||Boolean(catId));
   const rows=route==='offers'?data.products.filter(p=>data.offers.some(o=>o.productId===p.id)):data.products;
   cards=productCards(rows,origin);
   graph.push(breadcrumb(origin,[['Home','/'],[route==='offers'?'Offers':'Catalog','/'+route]]));
  }
  if(route==='category'){
   const c=data.categories.find(c=>c.id===url.searchParams.get('category'));
   if(!c){noindex=true;status=404;title='Category not found | GPSTORE';description='Browse GPSTORE categories.'}
   else{title=c.name+' | GPSTORE';description=summary(c.description,'Shop '+c.name+' at GPSTORE. Explore available products and gift ideas.');canonical=absolute(categoryPath(c.id),origin);image=safeImage(c.image,origin)||image;categoryHeading=c.name;cards=productCards(data.products.filter(p=>c.id==='trending'?p.trending:p.category===c.id),origin);graph.push(breadcrumb(origin,[['Home','/'],['Catalog','/catalog'],[c.name,categoryPath(c.id)]]))}
  }
  if(route==='product'){
   const p=data.products.find(p=>p.id===url.searchParams.get('item'));
   if(!p){title='Product not found | GPSTORE';description='Browse available products at GPSTORE.';canonical=origin+'/catalog';noindex=true;status=404;productHtml='<h1>Product not found.</h1><a href="/catalog">Browse products</a>'}
   else{
    const c=data.categories.find(c=>c.id===p.category);title=p.name+' | GPSTORE';description=summary(p.description,'Shop '+p.name+' at GPSTORE.');canonical=absolute(productPath(p.id),origin);image=safeImage(p.images?.[0],origin)||image;type='product';
    const images=(p.images||[]).map(v=>safeImage(v,origin)).filter(Boolean),offer=offerFor(p,canonical);
    const schema={'@type':'Product','@id':canonical+'#product',name:p.name,description:clean(p.description)||'Shop '+p.name+' at GPSTORE.',url:canonical,sku:p.id,...(images.length?{image:images}:{}),...(offer?{offers:offer}:{})};
    try{const ratings=await db.prepare("SELECT count(*) AS total,avg(json_extract(data,'$.rating')) AS average FROM records WHERE section='product_reviews' AND json_extract(data,'$.productId')=? AND coalesce(json_extract(data,'$.hidden'),0)=0").bind(p.id).first();if(ratings?.total)schema.aggregateRating={'@type':'AggregateRating',ratingValue:Number(ratings.average.toFixed(2)),reviewCount:ratings.total,bestRating:5,worstRating:1}}catch{}
    graph.push(schema,breadcrumb(origin,[['Home','/'],['Catalog','/catalog'],...(c?[[c.name,categoryPath(c.id)]]:[]),[p.name,productPath(p.id)]]));
    // Send the actual first displayed product photo in HTML, before the
    // storefront API arrives; reuse the same URL when the gallery hydrates.
    const initialVariant=p.type!=='simple'?p.variants.find(v=>available(p,v)):null;
    const displayImage=safeImage(initialVariant?.image||p.images?.[0],url.origin);
    productHtml='<a class="back-link" href="'+escapeHtml(c?categoryPath(c.id):'/catalog')+'">'+escapeHtml(c?.name||'Catalog')+'</a><div class="detail-layout"><div class="detail-gallery"><div class="detail-photo gallery-viewport">'+(displayImage?'<img src="'+escapeHtml(displayImage)+'" alt="'+escapeHtml(p.name)+'" width="750" height="1000" loading="eager" fetchpriority="high" decoding="async" draggable="false">':'')+'</div></div><div class="detail-copy"><h1>'+escapeHtml(p.name)+'</h1>'+(offer?'<p class="detail-price">₹'+escapeHtml(offer.price)+'</p>':'')+'<p class="detail-description">'+escapeHtml(p.description)+'</p></div></div>';
   }
  }
 }catch{ // A transient database issue must not break the storefront; client API can retry.
  if(route==='product'||route==='category'){noindex=true;canonical=absolute(url.pathname+url.search,origin)}
 }
 const content=metadata({title,description,canonical,image,graph,noindex,type}),rewriter=new HTMLRewriter().on('title',{element(e){e.setInnerContent(title)}}).on('meta[name="description"]',{element(e){e.setAttribute('content',description)}}).on('head',{element(e){e.append(content,{html:true})}});
 if(productHtml!==null)rewriter.on('#productContent',{element(e){e.setInnerContent(productHtml,{html:true})}});
 if(categoryHtml!==null)rewriter.on('#categories',{element(e){e.setInnerContent(categoryHtml,{html:true});e.setAttribute('aria-busy','false')}});
 if(cards!==null){rewriter.on('#products',{element(e){e.setInnerContent(cards,{html:true})}});if(route==='catalog')rewriter.on('#searchResults',{element(e){e.removeAttribute('hidden')}})}
 if(categoryHeading)rewriter.on('#heading',{element(e){e.setInnerContent(categoryHeading)}});
 const headers=new Headers(response.headers);headers.set('Cache-Control','no-cache');if(noindex)headers.set('X-Robots-Tag','noindex, follow');
 return rewriter.transform(new Response(response.body,{status,headers}));
}
