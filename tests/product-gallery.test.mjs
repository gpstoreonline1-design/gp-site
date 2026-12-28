import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
function harness(){
 const pendingFrames=new Map(),timers=new Map();let ticket=0;
 function node(){
  const events={},attrs={},classes=new Set();
  return {events,attrs,hidden:false,disabled:false,scrollLeft:0,textContent:'',clientWidth:320,offsetLeft:0,offsetWidth:62,classList:{add:n=>classes.add(n),remove:n=>classes.delete(n),toggle:(n,v)=>v?classes.add(n):classes.delete(n),contains:n=>classes.has(n)},setAttribute:(n,v)=>attrs[n]=v,addEventListener:(n,fn)=>events[n]=fn,scrollTo({left}){this.scrollLeft=left},setPointerCapture(){},emit(n,e={}){events[n]?.({preventDefault(){},...e})}};
 }
 const track=node(),thumbs=node(),prev=node(),next=node(),count=node();
 let slides=[],imgs=[],buttons=[],markupCount=0,thumbnailCount=0;
 Object.defineProperty(track,'innerHTML',{set(html){this.markup=html;markupCount++;const n=(html.match(/class="gallery-slide"/g)||[]).length;slides=Array.from({length:n},node);imgs=Array.from({length:n},node)},get(){return this.markup}});
 Object.defineProperty(thumbs,'innerHTML',{set(html){this.markup=html;thumbnailCount++;const n=(html.match(/data-photo=/g)||[]).length;buttons=Array.from({length:n},(_,i)=>({...node(),dataset:{photo:String(i)},offsetLeft:i*70}))},get(){return this.markup}});
 track.querySelectorAll=sel=>sel==='img'?imgs:slides;
 thumbs.querySelectorAll=()=>buttons;
 const root={isConnected:true,querySelector:sel=>({'.gallery-track':track,'.thumbs':thumbs,'[data-gallery-prev]':prev,'[data-gallery-next]':next,'.gallery-count':count}[sel])};
 const changes=[];
 const ctx={root,changes,esc:s=>String(s),imageUrl:s=>s,window:{matchMedia:()=>({matches:false})},requestAnimationFrame:fn=>(pendingFrames.set(++ticket,fn),ticket),cancelAnimationFrame:id=>pendingFrames.delete(id),setTimeout:fn=>(timers.set(++ticket,fn),ticket),clearTimeout:id=>timers.delete(id)};
 vm.createContext(ctx);
 vm.runInContext(source('js/product-gallery.js')+'\nglobalThis.gallery=createProductGallery(root,"Test product",i=>changes.push(i))',ctx);
 const frames=()=>{for(const [id,fn] of [...pendingFrames]){pendingFrames.delete(id);fn()}};
 const settle=()=>{track.emit('scroll');frames();track.emit('scrollend')};
 return {gallery:ctx.gallery,track,thumbs,prev,next,count,changes,frames,settle,get buttons(){return buttons},get imgs(){return imgs},get markupCount(){return markupCount},get thumbnailCount(){return thumbnailCount}};
}
test('native swipe, arrows, keyboard and thumbnails keep gallery selection synchronized without rebuilding images',()=>{
 const h=harness(),urls=['a.webp','b.webp','c.webp','d.webp'];
 assert.equal(h.gallery.setImages(urls,0),0);h.frames();h.settle();
 assert.equal(h.count.textContent,'1 / 4');assert.equal(h.prev.disabled,true);assert.equal(h.next.disabled,false);
 assert.match(h.track.innerHTML,/loading="lazy"/);assert.match(h.track.innerHTML,/fetchpriority="high"/);assert.equal(h.imgs[0].fetchPriority,'high');
 h.track.emit('pointerdown',{pointerType:'touch',pointerId:1});h.track.scrollLeft=320;h.settle();
 assert.equal(h.count.textContent,'2 / 4');assert.equal(h.buttons[1].attrs['aria-pressed'],'true');
 h.track.emit('pointerdown',{pointerType:'touch',pointerId:2});h.track.scrollLeft=0;h.settle();
 assert.equal(h.count.textContent,'1 / 4');
 h.next.emit('click');h.settle();assert.equal(h.count.textContent,'2 / 4');
 h.thumbs.emit('click',{target:{closest:()=>h.buttons[3]}});h.settle();assert.equal(h.count.textContent,'4 / 4');assert.equal(h.next.disabled,true);
 h.track.emit('keydown',{key:'ArrowLeft'});h.settle();assert.equal(h.count.textContent,'3 / 4');
 h.track.emit('pointerdown',{pointerType:'mouse',button:0,pointerId:3,clientX:140});h.track.emit('pointermove',{pointerId:3,clientX:230});h.track.emit('pointerup',{pointerId:3,clientX:230});h.settle();assert.equal(h.count.textContent,'2 / 4');
 assert.equal(h.gallery.setImages(urls,1),1);assert.equal(h.markupCount,1);assert.equal(h.thumbnailCount,1);
 assert.deepEqual(h.changes,[1,0,1,3,2,1]);
 h.gallery.setImages(['variant.webp'],0);h.frames();h.settle();assert.equal(h.prev.hidden,true);assert.equal(h.next.hidden,true);assert.equal(h.thumbs.hidden,true);
 assert.equal(h.track.scrollLeft,0);assert.equal(h.markupCount,2);h.gallery.destroy();
});
test('gallery and image guards are included, image space is reserved and order filters have separate labels',()=>{
 assert.match(source('product.html'),/js\/product-gallery\.js/);
 assert.match(source('js/store.js'),/createProductGallery/);
 assert.match(source('js/store.js'),/['"]contextmenu['"],['"]dragstart['"],['"]selectstart['"]/);
 assert.match(source('css/style.css'),/scroll-snap-type:x mandatory/);
 assert.match(source('css/style.css'),/-webkit-touch-callout:none/);
 assert.match(source('js/admin.js'),/class="controls order-controls"/);
 assert.match(source('css/admin.css'),/\.order-stat-grid\{margin:0 0 24px/);
});
