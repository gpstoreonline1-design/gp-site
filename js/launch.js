(function(){
 'use strict';
 // Launch on every full homepage load. No persistent or per-session flag.
 if(!document.body||typeof HTMLDialogElement==='undefined')return;
 // Legacy hash URLs are redirected by core.js.
 if(/^#(home|catalog|category|product|cart|order|offers|admin)(\?|$)/.test(location.hash))return;
 const dialog=document.createElement('dialog');dialog.className='gp-launch';dialog.setAttribute('aria-label','GP Store launch');
 dialog.innerHTML='<div class="gp-launch-stage"><span class="gp-launch-accent gp-launch-accent-left"></span><span class="gp-launch-accent gp-launch-accent-right"></span><img class="gp-launch-logo" alt="GP Store"><div class="gp-launch-intro"><p>THE OFFICIAL WEBSITE LAUNCH</p><button class="gp-launch-button" type="button" autofocus>Launch GP Store</button></div><div class="gp-launch-count" hidden><p>THE OFFICIAL WEBSITE LAUNCH</p><div class="gp-launch-dial"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="gp-launch-track" cx="50" cy="50" r="47"/><circle class="gp-launch-progress" cx="50" cy="50" r="47" pathLength="100"/></svg><strong class="gp-launch-number" aria-live="polite">3</strong></div></div><div class="gp-launch-reveal" hidden><h1>We are <span>live.</span></h1><p>GPSTORE.IN</p></div><div class="gp-launch-popper gp-launch-popper-left" aria-hidden="true"></div><div class="gp-launch-popper gp-launch-popper-right" aria-hidden="true"></div><canvas aria-hidden="true"></canvas></div>';
 dialog.querySelector('img').src=assetUrl('assets/logo.webp');document.body.append(dialog);
 const intro=dialog.querySelector('.gp-launch-intro'),button=dialog.querySelector('.gp-launch-button'),count=dialog.querySelector('.gp-launch-count'),dial=dialog.querySelector('.gp-launch-dial'),digit=dialog.querySelector('.gp-launch-number'),reveal=dialog.querySelector('.gp-launch-reveal'),canvas=dialog.querySelector('canvas');
 let closed=false,started=false,frame=0,timer=0;const previousOverflow=document.body.style.overflow;
 function finish(){if(closed)return;closed=true;clearTimeout(timer);cancelAnimationFrame(frame);if(dialog.open)dialog.close();dialog.remove();document.body.style.overflow=previousOverflow}
 // Entry is intentionally click-to-launch; do not accidentally dismiss the pre-launch screen.
 dialog.addEventListener('cancel',e=>e.preventDefault());
 try{dialog.showModal()}catch{dialog.remove();return}
 document.body.style.overflow='hidden';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function blast(){
  if(reduced)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  let W,H,dpr;function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}resize();
  const colours=['#f10306','#ffcf32','#1989ff','#16b97c','#a84cff','#f9689e','#ff8c24','#e7b940'];
  const particles=[],number=W<600?95:180;
  function burst(side){
   for(let i=0;i<number;i++){
    const a=-Math.PI/2+(side===0?.68:-.68)+(Math.random()-.5)*1.45;
    const v=(.55+Math.random()*.85)*Math.min(W,H)*1.38;
    particles.push({x:side?W*.94:W*.06,y:H*.84,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:Math.random()*6.28,spin:(Math.random()-.5)*16,s:5+Math.random()*11,col:colours[i%colours.length],phase:Math.random()*6.28,ribbon:i%5===0});
   }
  }
  burst(0);burst(1);const begin=performance.now();let prev=begin,second=false;
  function draw(t){
   if(closed)return;
   if(W!==innerWidth||H!==innerHeight)resize();
   const dt=Math.min((t-prev)/1000,.04);prev=t;ctx.clearRect(0,0,W,H);
   if(!second&&t-begin>=550){second=true;burst(0);burst(1);dialog.classList.add('gp-launch-second')}
   for(const p of particles){
    p.vy+=H*.66*dt;p.vx*=Math.pow(.75,dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.spin*dt;
    if(p.y>H+50||p.x<-50||p.x>W+50)continue;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillStyle=p.col;
    const flip=.25+.75*Math.abs(Math.cos(p.r+p.phase));
    ctx.fillRect(-p.s/2,-p.s/4,p.ribbon?p.s*1.8:p.s,p.s*.6*flip);ctx.restore();
   }
   frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
 }
 function showLive(){if(closed)return;count.hidden=true;reveal.hidden=false;dialog.classList.add('gp-launch-celebrate');blast();timer=setTimeout(finish,reduced?1000:3500)}
 // Wait indefinitely for the launch button. Repeated clicks cannot restart the sequence.
 button.addEventListener('click',()=>{
  if(started||closed)return;
  started=true;button.disabled=true;intro.hidden=true;count.hidden=false;
  const begin=performance.now();let last=-1;
  function tick(now){
   if(closed)return;
   const n=Math.floor((now-begin)/1000);
   if(n>=3){showLive();return}
   if(n!==last){last=n;digit.textContent=String(3-n);dial.classList.remove('gp-launch-tick');void dial.offsetWidth;dial.classList.add('gp-launch-tick')}
   frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
 });
})();
