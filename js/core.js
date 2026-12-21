'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const assetUrl=path=>globalThis.GP_ASSET_MAP?.[path]||path;
const imageUrl=v=>/^(?:assets\/[\w.-]+|\/_static\/assets\/[a-f0-9]{16}-[\w.-]+|\/api\/media\/[a-f0-9]{64}|https:\/\/[^\s"'<>]+|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/.test(v||'')?assetUrl(v):assetUrl('assets/logo.webp');
const paths={shield:'<path d="M12 3 20 6v6c0 4-4 7-8 9-4-2-8-5-8-9V6z"/><path d="m8 12 3 3 5-6"/>',truck:'<path d="M3 5h11v12H3zM14 10h4l3 4v3h-7z"/><circle cx="7" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>',return:'<path d="M4 10h10a6 6 0 0 1 0 12M4 10l5-5M4 10l5 5"/>',check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',support:'<path d="M4 13v-2a8 8 0 0 1 16 0v2M4 13h3v6H4zM17 13h3v6h-3zM17 19c0 2-2 3-5 3"/>',box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8C4 8 5 1 9 3l3 5C20 8 19 1 15 3z"/>',warranty:'<circle cx="12" cy="9" r="6"/><path d="m8 14-2 7 6-3 6 3-2-7m-7-5 2 2 4-4"/>',heart:'<path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',cart:'<path d="M4 7h16l1 14H3L4 7Z M8 8V6a4 4 0 0 1 8 0v2"/>',arrow:'<path d="m8 5 7 7-7 7"/>'};
const svg=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.info)+'</svg>';
const policyIcons=['shield','truck','return','check','support','box','info','clock','gift','warranty','heart','lock'];
async function api(path,method='GET',body={}) {
 const r=await fetch(path,{method,credentials:'same-origin',cache:'no-store',headers:method==='GET'?{}:{'Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify(body)})});
 let result;try{result=await r.json()}catch{throw Error('Store service unavailable. Please try again.')}
 if(!r.ok)throw Error(result.error||'Request failed');return result;
}

// Keep bookmarks and previously saved banner links from the original hash-based site working.
function legacyRoute(){
 const old=location.hash.match(/^#(home|catalog|category|product|cart|order|offers|admin)(\?.*)?$/);
 if(!old)return;
 const target=(old[1]==='home'?'index':old[1])+'.html'+(old[2]||'');
 location.replace(target);
}
legacyRoute();
window.addEventListener('hashchange',legacyRoute);
