// Publish the storefront only; Functions and the D1 migration stay outside dist.
import {cpSync,copyFileSync,mkdirSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'dist');
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
for(const page of ['index','catalog','category','product','cart','order','offers','admin'])copyFileSync(resolve(root,page+'.html'),resolve(out,page+'.html'));
for(const folder of ['assets','css','js'])cpSync(resolve(root,folder),resolve(out,folder),{recursive:true});
for(const name of ['_headers','_routes.json','robots.txt'])copyFileSync(resolve(root,'config',name),resolve(out,name));
console.log('GPSTORE storefront built to dist/');
