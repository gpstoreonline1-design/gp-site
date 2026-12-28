// Publish the storefront only. Fingerprint browser scripts, styles, and bundled images.
import {cpSync,copyFileSync,mkdirSync,rmSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,extname,basename} from 'node:path';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'dist');
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
for(const folder of ['assets','css','js'])cpSync(resolve(root,folder),resolve(out,folder),{recursive:true});
const staticRoot=resolve(out,'_static');mkdirSync(resolve(staticRoot,'assets'),{recursive:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16);
const assetMap=Object.create(null);
for(const file of readdirSync(resolve(root,'assets'),{withFileTypes:true})){
 if(!file.isFile())continue;
 const bytes=readFileSync(resolve(root,'assets',file.name)),hashed=sha(bytes)+'-'+file.name;
 writeFileSync(resolve(staticRoot,'assets',hashed),bytes);assetMap['assets/'+file.name]='/_static/assets/'+hashed;
}
const versions=new Map();
function fingerprint(path){
 if(versions.has(path))return versions.get(path);
 let bytes=readFileSync(resolve(root,path));
 if(path==='js/core.js')bytes=Buffer.concat([Buffer.from("'use strict';\nglobalThis.GP_ASSET_MAP=Object.freeze("+JSON.stringify(assetMap)+");\n"),bytes]);
 const ext=extname(path),name=basename(path,ext)+'-'+sha(bytes)+ext;
 writeFileSync(resolve(staticRoot,name),bytes);const url='/_static/'+name;versions.set(path,url);return url;
}
for(const page of ['index','catalog','category','product','cart','order','offers','review','tracking','admin']){
 let html=readFileSync(resolve(root,page+'.html'),'utf8');
 html=html.replace(/((?:src|href)=")((?:js|css)\/[\w./-]+\.(?:js|css))(")/g,(_,a,path,b)=>a+fingerprint(path)+b);
 html=html.replace(/((?:src|href)=")(assets\/[\w.-]+)(")/g,(_,a,path,b)=>a+(assetMap[path]||path)+b);
 writeFileSync(resolve(out,page+'.html'),html);
}
const manifest=JSON.parse(readFileSync(resolve(root,'manifest.webmanifest'),'utf8'));
for(const icon of manifest.icons)icon.src=assetMap[icon.src.replace(/^\//,'')]||icon.src;
writeFileSync(resolve(out,'manifest.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
const sw=readFileSync(resolve(root,'sw.js'),'utf8');
const swVersion=sha(sw+JSON.stringify(assetMap)+JSON.stringify([...versions]));
writeFileSync(resolve(out,'sw.js'),'self.GP_SW_VERSION='+JSON.stringify(swVersion)+';\n'+sw);
// Keep stable original paths available for existing links and older open tabs.
for(const name of ['_headers','_routes.json','robots.txt'])copyFileSync(resolve(root,'config',name),resolve(out,name));
console.log('GPSTORE storefront built with fingerprinted assets in dist/');
