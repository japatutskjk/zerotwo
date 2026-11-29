import {copyArchiveFiles,verifyArchiveFiles} from './recognitionFiles.js';
import {copyPublicationAssets,verifyPublicationAssets} from './publicationAssetsBackup.js';
import {evidenceReferences,verifyEvidenceFiles,copyEvidenceFiles} from './evidenceBackup.js';
import fs from'node:fs';import path from'node:path';import{createHash,randomUUID}from'node:crypto';import{atomicWriteJson}from'../../services/jsonStore.js';
import{verifyData}from'./verifyService.js';
export const names=['config.json','gincanas.json'];export const digest=value=>createHash('sha256').update(value).digest('hex');
export function createBackup(directory,{label='manual',pinned=false}={}){
 const target=path.join(directory,'backups',`${label}-${Date.now()}-${randomUUID().slice(0,8)}`);fs.mkdirSync(target,{recursive:true});const manifest={version:1,createdAt:new Date().toISOString(),pinned,files:{}};
 for(const name of names){const source=path.join(directory,name);if(!fs.existsSync(source)){manifest.files[name]={missing:true};continue;}const bytes=fs.readFileSync(source);fs.writeFileSync(path.join(target,name),bytes,{flag:'wx'});manifest.files[name]={bytes:bytes.length,sha256:digest(bytes)};}
 const data=Object.fromEntries(names.map(n=>[n,manifest.files[n].missing?{}:JSON.parse(fs.readFileSync(path.join(target,n),'utf8').replace(/^\uFEFF/,''))]));const evidence=copyEvidenceFiles(directory,target,data);if(evidence.length){manifest.version=2;manifest.evidence=evidence.map(f=>({path:f.path,bytes:f.size,sha256:f.sha256}));}
 const archives=copyArchiveFiles(directory,target,data);if(archives.length){manifest.version=3;manifest.archives=archives;}
 const assets=copyPublicationAssets(directory,target,data);if(assets.length){manifest.version=4;manifest.assets=assets;}
 atomicWriteJson(path.join(target,'manifest.json'),manifest);verifyBackup(target);return target;
}
export function verifyBackup(target){
 const manifest=JSON.parse(fs.readFileSync(path.join(target,'manifest.json'),'utf8')),data={};if(![1,2,3,4].includes(manifest.version))throw Error('Versão de backup futura ou não suportada.');
 for(const name of names){const item=manifest.files?.[name];if(!item)throw Error('Manifesto de backup incompleto.');if(item.missing){data[name]={};continue;}const bytes=fs.readFileSync(path.join(target,name));if(digest(bytes)!==item.sha256||bytes.length!==item.bytes)throw Error('Hash/tamanho de backup inválido.');data[name]=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));}
 const evidence=verifyEvidenceFiles(target,data);if(evidence.length&&(!Array.isArray(manifest.evidence)||evidence.some(f=>!manifest.evidence.some(v=>v.path===f.path&&v.bytes===f.size&&v.sha256===f.sha256))))throw Error('Manifesto não cobre evidências.');
 const archives=verifyArchiveFiles(target,data);if(archives.length&&(!Array.isArray(manifest.archives)||archives.some(f=>!manifest.archives.some(v=>v.path===f.path&&v.sha256===f.sha256&&v.bytes===f.bytes))))throw Error('Manifesto não cobre arquivos históricos.');
 const assets=verifyPublicationAssets(target,data);if(assets.length&&(!Array.isArray(manifest.assets)||assets.some(f=>!manifest.assets.some(v=>v.path===f.path&&v.sha256===f.sha256&&v.size===f.size))))throw Error('Manifesto não cobre imagens/chaves privadas.');
 return{manifest,data};
}
export function pruneBackups(directory,{now=Date.now()}={}){
 const root=path.resolve(directory,'backups');if(!fs.existsSync(root))return[];
 const entries=fs.readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.isSymbolicLink()).flatMap(e=>{try{const target=path.join(root,e.name),{manifest}=verifyBackup(target);return[{target,manifest,time:Date.parse(manifest.createdAt)}];}catch{return[];}}).sort((a,b)=>b.time-a.time);
 const removed=[];for(let i=0;i<entries.length;i++){const e=entries[i];if(i<20||now-e.time<14*86400000||e.manifest.pinned||!Number.isFinite(e.time))continue;
  const resolved=fs.realpathSync(e.target);if(path.dirname(resolved)!==fs.realpathSync(root))throw Error('Backup fora do diretório esperado.');fs.rmSync(resolved,{recursive:true});removed.push(path.basename(resolved));}
 return removed;
}
export function recoverRestore(directory){const file=path.join(directory,'.restore-journal.json');if(!fs.existsSync(file))return false;const journal=JSON.parse(fs.readFileSync(file,'utf8'));for(const name of names)if(digest(JSON.stringify(journal.data[name]))!==journal.hashes[name])throw Error('Journal de restauração corrompido.');const checked=verifyData(journal.data);if(!checked.ok)throw Error(checked.errors.join('; '));verifyEvidenceFiles(directory,journal.data);verifyArchiveFiles(directory,journal.data);verifyPublicationAssets(directory,journal.data);for(const name of names)atomicWriteJson(path.join(directory,name),journal.data[name]);fs.unlinkSync(file);return true;}
export function restoreBackup(directory,target,{dryRun=true}={}){
 if(fs.existsSync(path.join(directory,'.restore-journal.json')))throw Error('Restauração anterior pendente: recuperar antes de iniciar outra.');
 const {data}=verifyBackup(target);const checked=verifyData(data);if(!checked.ok)throw Error(checked.errors.join('; '));if(dryRun)return{dryRun:true,files:names};
 copyEvidenceFiles(target,directory,data);copyArchiveFiles(target,directory,data);copyPublicationAssets(target,directory,data);
 const safety=createBackup(directory,{label:'pre-restore',pinned:true});atomicWriteJson(path.join(directory,'.restore-journal.json'),{data,hashes:Object.fromEntries(names.map(name=>[name,digest(JSON.stringify(data[name]))]))});recoverRestore(directory);return{dryRun:false,safety};
}
