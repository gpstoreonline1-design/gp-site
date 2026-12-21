// Read raster dimensions from the encoded file header. Browser uploads are
// canvas-encoded; PNG/JPEG support also covers browsers without WebP encoding.
export const PRODUCT_WIDTH=750, PRODUCT_HEIGHT=1000;
export function imageDimensions(bytes,mime){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const tag=(o,n)=>String.fromCharCode(...b.subarray(o,o+n));
 if(mime==='image/png'&&b.length>=24&&tag(0,8)==='\x89PNG\r\n\x1a\n'&&tag(12,4)==='IHDR')return [d.getUint32(16),d.getUint32(20)];
 if(mime==='image/webp'&&b.length>=30&&tag(0,4)==='RIFF'&&tag(8,4)==='WEBP'){
  const kind=tag(12,4);
  if(kind==='VP8X')return [1+b[24]+(b[25]<<8)+(b[26]<<16),1+b[27]+(b[28]<<8)+(b[29]<<16)];
  if(kind==='VP8 '&&b[23]===0x9d&&b[24]===1&&b[25]===0x2a)return [d.getUint16(26,true)&0x3fff,d.getUint16(28,true)&0x3fff];
  if(kind==='VP8L'&&b[20]===0x2f){const bits=d.getUint32(21,true);return [1+(bits&0x3fff),1+((bits>>>14)&0x3fff)]}
 }
 if(mime==='image/jpeg'&&b.length>=4&&b[0]===255&&b[1]===216){
  let i=2;
  while(i+3<b.length){
   if(b[i++]!==255)return null;
   while(i<b.length&&b[i]===255)i++;
   const marker=b[i++];if(marker===0xda||marker===0xd9)break;
   if(marker===1||(marker>=0xd0&&marker<=0xd7))continue;
   if(i+2>b.length)break;
   const size=d.getUint16(i);if(size<2||i+size>b.length)break;
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&size>=8)return [d.getUint16(i+5),d.getUint16(i+3)];
   i+=size;
  }
 }
 return null;
}
export function isProductImage(bytes,mime){
 const size=imageDimensions(bytes,mime);
 return !!size&&size[0]===PRODUCT_WIDTH&&size[1]===PRODUCT_HEIGHT;
}

export function isReviewImage(bytes,mime){
 const size=imageDimensions(bytes,mime);
 return !!size&&size[0]===1000&&size[1]===750;
}
