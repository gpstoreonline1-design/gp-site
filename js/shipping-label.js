'use strict';
/* GP shipping labels: local QR generation, Code 128-B, and a 4×6 inch PDF. */
(function(g){
const W=1200,H=1800,RED='#f10306';
const patterns='212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
const clean=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'');
const xml=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const recipient=o=>o.shipping||o.customer||{};
const slipAmount=o=>typeof o.slipAmount==='number'&&Number.isFinite(o.slipAmount)?o.slipAmount:Number(o.total)||0;
const formatRate=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
function orderUrl(origin,reference){const u=new URL('/admin.html',origin);u.searchParams.set('order',reference);return u.href}
function code128(value){
 const codes=Array.from(value,c=>c.charCodeAt(0)-32);
 if(!codes.length||codes.some(c=>c<0||c>94))throw Error('Invalid order reference for barcode');
 const checksum=(104+codes.reduce((sum,c,i)=>sum+c*(i+1),0))%103;
 return [104,...codes,checksum,106].map(i=>patterns[i]).join('').split('').map(Number);
}
function barcodeSVG(value,x,y,width,height){
 const widths=code128(value),total=widths.reduce((a,b)=>a+b,0),unit=Math.floor(width/(total+20));
 if(unit<2)throw Error('Order reference is too long for the barcode');
 let cursor=x+Math.floor((width-total*unit)/2),out='';
 widths.forEach((n,i)=>{if(i%2===0)out+='<rect x="'+cursor+'" y="'+y+'" width="'+(n*unit)+'" height="'+height+'"/>';cursor+=n*unit});
 return '<g fill="#000" shape-rendering="crispEdges">'+out+'</g>';
}
function qrSVG(value,x,y,size){
 const qr=new g.GPQRCode(-1,0);qr.addData(value);qr.make();
 const n=qr.getModuleCount(),unit=Math.floor(size/(n+8)),offset=Math.floor((size-(n+8)*unit)/2)+4*unit;
 if(unit<2)throw Error('Order details link is too long for the QR code');
 let out='';
 for(let row=0;row<n;row++){let col=0;while(col<n){if(!qr.isDark(row,col)){col++;continue}const start=col;while(col<n&&qr.isDark(row,col))col++;out+='<rect x="'+(x+offset+start*unit)+'" y="'+(y+offset+row*unit)+'" width="'+((col-start)*unit)+'" height="'+unit+'"/>'}}
 return '<rect x="'+x+'" y="'+y+'" width="'+size+'" height="'+size+'" fill="#fff"/><g fill="#000" shape-rendering="crispEdges">'+out+'</g>';
}
function wrap(text,width,font,bold,measure){
 const lines=[];let line='';
 for(const paragraph of clean(text).split(/\r?\n/)){
  for(const word of paragraph.trim().split(/\s+/).filter(Boolean)){
   const candidate=line?line+' '+word:word;
   if(measure(candidate,font,bold)<=width){line=candidate;continue}
   if(line){lines.push(line);line=''}
   for(const c of word){if(line&&measure(line+c,font,bold)>width){lines.push(line);line=''}line+=c}
  }
  if(line){lines.push(line);line=''}
 }
 return lines.length?lines:[''];
}
function fit(text,width,height,max,min,bold,measure){
 for(let font=max;font>=min;font--){const lines=wrap(text,width,font,bold,measure),step=Math.ceil(font*1.28);if(lines.length*step<=height)return{font,lines,step}}
 const lines=wrap(text,width,min,bold,measure),step=Math.ceil(min*1.28);
 if(lines.length*step>height)throw Error('Shipping address is too long for this label. Please shorten it using Edit slip.');
 return{font:min,lines,step};
}
function textRows(layout,x,y,bold){
 return layout.lines.map((line,i)=>'<text x="'+x+'" y="'+(y+i*layout.step+layout.font)+'" font-size="'+layout.font+'" font-weight="'+(bold?700:400)+'">'+xml(line)+'</text>').join('');
}
function labelSVG(order,origin,logo,measure=(t,f)=>Array.from(t).length*f*.58){
 const c=recipient(order),ref=clean(order.reference);
 if(!/^GP-[A-F0-9]{12}$/i.test(ref))throw Error('Invalid order reference');
 const phone=clean(c.phone).replace(/\s/g,''),contact=phone.startsWith('+')?phone:'+91 '+phone;
 const name=fit(c.name,690,205,57,28,true,measure),nameTop=395,addressTop=nameTop+name.lines.length*name.step+17;
 const address=fit([c.address,[c.city,c.pin].filter(Boolean).join(' – '),[c.state,'India'].filter(Boolean).join(', ')].filter(Boolean).join('\n'),690,1105-addressTop,43,22,false,measure);
 const qr=qrSVG(orderUrl(origin,ref),781,410,360),barcode=barcodeSVG(ref,45,1255,1110,235);
 const original=Number(order.total)||0,final=slipAmount(order),changed=final!==original;
 const rateSvg='<text x="961" y="871" text-anchor="middle" font-size="25" font-weight="700" fill="#555">ORDER AMOUNT</text>'+
 (changed?'<text x="961" y="924" text-anchor="middle" font-size="36" fill="#777" text-decoration="line-through">'+xml(formatRate(original))+'</text>':'')+
 '<text x="961" y="'+(changed?989:932)+'" text-anchor="middle" font-size="46" font-weight="700" fill="'+RED+'">'+xml(formatRate(final))+'</text>';
 const logoSvg=/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(logo||'')?'<image href="'+logo+'" x="70" y="55" width="545" height="198" preserveAspectRatio="xMidYMid meet"/>':'<text x="70" y="204" font-size="164" font-style="italic" font-weight="900" fill="#fff">GP</text>';
 return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" font-family="Arial,Helvetica,Noto Sans,sans-serif" fill="#161616">'+
 '<rect width="'+W+'" height="'+H+'" fill="#fff"/><rect x="18" y="18" width="1164" height="1764" rx="30" stroke="'+RED+'" stroke-width="10" fill="#fff"/>'+
 '<path d="M48 23H1152Q1177 23 1177 48V288H23V48Q23 23 48 23Z" fill="'+RED+'"/>'+logoSvg+
 '<path d="M827 288 1070 23H1091L848 288ZM882 288 1125 23H1155L912 288Z" fill="#fff"/><path d="M23 301H1177" stroke="'+RED+'" stroke-width="5"/>'+
 '<rect x="53" y="331" width="232" height="58" rx="12" fill="'+RED+'"/><text x="73" y="373" font-size="38" fill="#fff" font-weight="700">SHIP TO</text>'+
 textRows(name,53,nameTop,true)+textRows(address,53,addressTop,false)+
 '<path d="M760 401V788" stroke="#eee" stroke-width="4"/>'+qr+
 '<text x="961" y="804" text-anchor="middle" font-size="25" fill="#555">Scan for order details</text>'+rateSvg+
 '<path d="M23 1120H1177M23 1223H1177" stroke="'+RED+'" stroke-width="5"/>'+
 '<text x="56" y="1160" font-size="24" font-weight="700" fill="#666">PHONE</text><text x="56" y="1200" font-size="38" font-weight="700">'+xml(contact)+'</text>'+
 '<path d="M718 1138V1206" stroke="#e7e7e7" stroke-width="4"/><text x="754" y="1160" font-size="24" font-weight="700" fill="#666">PIN CODE</text><text x="754" y="1200" font-size="38" font-weight="700">'+xml(c.pin)+'</text>'+
 barcode+'<text x="600" y="1536" font-size="29" text-anchor="middle" font-weight="700" fill="#555">GP TRACKING NO.</text><text x="600" y="1592" font-size="51" text-anchor="middle" font-weight="700">'+xml(ref)+'</text>'+
 '<path d="M23 1663H665L726 1602H1177V1752Q1177 1777 1152 1777H48Q23 1777 23 1752Z" fill="'+RED+'"/><path d="M750 1777 912 1615H938L776 1777ZM810 1777 972 1615H998L836 1777Z" fill="#fff"/>'+
 '<text x="54" y="1738" font-size="30" font-weight="700" fill="#fff">GPSTORE</text></svg>';
}
// A lossless single-page 4x6 inch PDF; the 1200×1800 pixel image is 300 DPI.
async function pdfFromRGB(rgb,width=W,height=H){
 const enc=new TextEncoder(),parts=[],offsets=[0];let size=0;
 const add=part=>{const bytes=typeof part==='string'?enc.encode(part):part;parts.push(bytes);size+=bytes.length};
 let image=rgb,filter='';
 if(typeof CompressionStream==='function'){try{const stream=new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));image=new Uint8Array(await new Response(stream).arrayBuffer());filter='/Filter /FlateDecode '}catch{}}
 const object=(n,header,stream)=>{offsets[n]=size;add(n+' 0 obj\n'+header);if(stream){add('\nstream\n');add(stream);add('\nendstream')}add('\nendobj\n')};
 add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 288 432] /Resources << /XObject << /Label 4 0 R >> >> /Contents 5 0 R >>');
 object(4,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 '+filter+'/Length '+image.length+' >>',image);
 const commands=enc.encode('q\n288 0 0 432 0 0 cm\n/Label Do\nQ\n');object(5,'<< /Length '+commands.length+' >>',commands);
 const start=size;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}
let logoPromise;
function brandLogo(){if(!logoPromise)logoPromise=fetch(typeof imageUrl==='function'?imageUrl('assets/mark.png'):'assets/mark.png',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Logo unavailable');return r.blob()}).then(blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)})).catch(()=>'' );return logoPromise}
async function downloadSlip(order){
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});if(!ctx)throw Error('Your browser cannot generate the shipping label');
 const logo=await brandLogo(),measure=(text,font,bold)=>{ctx.font=(bold?'700 ':'400 ')+font+'px Arial, Helvetica, sans-serif';return ctx.measureText(text).width};
 const svg=labelSVG(order,location.origin,logo,measure),src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Could not render shipping label'));image.src=src});
 ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.drawImage(image,0,0,W,H);const rgba=ctx.getImageData(0,0,W,H).data,rgb=new Uint8Array(W*H*3);for(let i=0,j=0;i<rgba.length;i+=4){rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2]}
 const pdf=await pdfFromRGB(rgb),url=URL.createObjectURL(pdf),a=document.createElement('a');a.href=url;a.download='GPSTORE-'+order.reference+'-Shipping-Label.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
g.GPLabels={recipient,slipAmount,orderUrl,code128,qrSVG,barcodeSVG,labelSVG,pdfFromRGB,downloadSlip};
})(globalThis);
