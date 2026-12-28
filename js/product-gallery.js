'use strict';
// Native horizontal scroll-snap gallery. Browsers handle touch momentum and
// page scrolling; desktop buttons, keyboard, thumbnails and mouse drag share
// one selected-image state. No external libraries or image transformations.
function createProductGallery(root,name,onChange){
 const track=root.querySelector('.gallery-track'),thumbs=root.querySelector('.thumbs');
 const prev=root.querySelector('[data-gallery-prev]'),next=root.querySelector('[data-gallery-next]'),count=root.querySelector('.gallery-count');
 let urls=[],index=0,frame=0,resizeFrame=0,observer=null,drag=null,programmatic=null,settleTimer=0,lastWidth=0;
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const clamp=n=>Math.max(0,Math.min(urls.length-1,Math.trunc(Number(n)||0)));
 function prioritize(){
  track.querySelectorAll('img').forEach((img,i)=>{
   if(Math.abs(i-index)<=1)img.loading='eager';
   img.fetchPriority=i===index?'high':'low';
  });
 }
 function update(nextIndex,notify=true){
  const n=clamp(nextIndex),changed=n!==index;index=n;
  prev.disabled=index===0;next.disabled=index>=urls.length-1;
  const multiple=urls.length>1;prev.hidden=next.hidden=!multiple;count.hidden=!multiple;thumbs.hidden=!multiple;
  count.textContent=(index+1)+' / '+urls.length;
  track.querySelectorAll('.gallery-slide').forEach((slide,i)=>slide.setAttribute('aria-hidden',String(i!==index)));
  thumbs.querySelectorAll('[data-photo]').forEach((button,i)=>{
   button.classList.toggle('active',i===index);button.setAttribute('aria-pressed',String(i===index));
   // Scroll only the thumbnail strip, never vertically move the page.
   if(i===index&&multiple&&thumbs.clientWidth){
    if(button.offsetLeft<thumbs.scrollLeft)thumbs.scrollLeft=button.offsetLeft;
    else if(button.offsetLeft+button.offsetWidth>thumbs.scrollLeft+thumbs.clientWidth)thumbs.scrollLeft=button.offsetLeft+button.offsetWidth-thumbs.clientWidth;
   }
  });
  prioritize();if(changed&&notify)onChange(index);
 }
 function settled(){
  if(!root.isConnected)return;
  programmatic=null;
  const w=track.clientWidth;if(w)update(Math.round(track.scrollLeft/w));
 }
 function moveTo(i,animate=true,notify=true){
  if(!urls.length)return;
  const n=clamp(i),width=track.clientWidth;update(n,notify);
  clearTimeout(settleTimer);programmatic=n;
  track.scrollTo({left:n*width,behavior:animate&&!reduced()?'smooth':'auto'});
  settleTimer=setTimeout(settled,animate&&!reduced()?550:60);
 }
 function syncScroll(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;if(!root.isConnected||!urls.length)return;
   const width=track.clientWidth;if(!width)return;
   if(width!==lastWidth){lastWidth=width;moveTo(index,false,false);return}
   // Do not replace a requested thumbnail selection with intermediate slides
   // while the smooth scroll is in flight. A real touch/drag cancels it.
   if(programmatic!==null){
    if(Math.abs(track.scrollLeft-programmatic*width)<2){programmatic=null;clearTimeout(settleTimer)}
    return;
   }
   update(Math.round(track.scrollLeft/width));
  });
 }
 function setImages(images,requested=0){
  const clean=[...new Set(images.map(imageUrl))],same=clean.length===urls.length&&clean.every((url,i)=>url===urls[i]);
  if(!clean.length)clean.push(imageUrl('assets/logo.webp'));
  if(!same){
   urls=clean;index=clamp(requested);
   track.innerHTML=urls.map((url,i)=>'<div class="gallery-slide" role="group" aria-label="Image '+(i+1)+' of '+urls.length+'"><img src="'+esc(url)+'" alt="'+esc(name)+' — image '+(i+1)+'" width="750" height="1000" draggable="false" decoding="async" loading="'+(Math.abs(i-index)<=1?'eager':'lazy')+'" fetchpriority="'+(i===index?'high':'low')+'"></div>').join('');
   thumbs.innerHTML=urls.map((url,i)=>'<button type="button" data-photo="'+i+'" aria-label="View image '+(i+1)+'" aria-pressed="false"><img src="'+esc(url)+'" alt="" width="750" height="1000" draggable="false" decoding="async" loading="lazy" fetchpriority="low"></button>').join('');
   lastWidth=track.clientWidth;moveTo(index,false,false);
   // For a newly exposed gallery (e.g. on the first render), re-align after layout.
   cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;if(root.isConnected){lastWidth=track.clientWidth;moveTo(index,false,false)}});
  }else if(clamp(requested)!==index)moveTo(requested,false,false);
  else update(index,false);
  return index;
 }
 function cancelSelection(){programmatic=null;clearTimeout(settleTimer);track.scrollTo({left:track.scrollLeft,behavior:'auto'})}
 prev.addEventListener('click',()=>moveTo(index-1));next.addEventListener('click',()=>moveTo(index+1));
 thumbs.addEventListener('click',e=>{const b=e.target.closest('[data-photo]');if(b)moveTo(Number(b.dataset.photo))});
 track.addEventListener('scroll',syncScroll,{passive:true});
 track.addEventListener('scrollend',settled,{passive:true});
 track.addEventListener('keydown',e=>{
  const target={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:urls.length-1}[e.key];
  if(target!==undefined){e.preventDefault();moveTo(target)}
 });
 track.addEventListener('pointerdown',e=>{
  cancelSelection();
  // Native swipe/momentum on touch and pen. Only implement click-and-drag for mouse.
  if(e.pointerType!=='mouse'||e.button!==0||urls.length<2)return;
  drag={id:e.pointerId,x:e.clientX,scroll:track.scrollLeft};track.setPointerCapture(e.pointerId);track.classList.add('gallery-dragging');e.preventDefault();
 });
 track.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)track.scrollLeft=drag.scroll+drag.x-e.clientX});
 function endDrag(e){if(drag?.id!==e.pointerId)return;const dx=e.clientX-drag.x,starting=Math.round(drag.scroll/Math.max(1,track.clientWidth));drag=null;track.classList.remove('gallery-dragging');moveTo(Math.abs(dx)>45?starting+(dx<0?1:-1):Math.round(track.scrollLeft/Math.max(1,track.clientWidth)))}
 track.addEventListener('pointerup',endDrag);track.addEventListener('pointercancel',endDrag);
 if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(()=>{if(root.isConnected&&track.clientWidth&&track.clientWidth!==lastWidth){lastWidth=track.clientWidth;moveTo(index,false,false)}});observer.observe(track)}
 function destroy(){observer?.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);clearTimeout(settleTimer)}
 return {setImages,destroy};
}
