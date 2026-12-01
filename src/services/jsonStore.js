import {assertStorageHealthy} from './cloud/runtime.js';
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';import{EventEmitter}from'node:events';
const queues=new Map(),active=new Set();export const repositoryEvents=new EventEmitter();
export const dataDirectory=()=>process.env.KYOTA_DATA_DIR||fileURLToPath(new URL('../../data/',import.meta.url));
const oversizedFiles=new Set();
export function atomicWriteJson(file,data){
 assertStorageHealthy();
 fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.tmp',fd=fs.openSync(temp,'w');try{fs.writeFileSync(fd,JSON.stringify(data,null,path.basename(file)==='gincanas.json'?undefined:2),'utf8');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 for(let attempt=0;;attempt++){try{fs.renameSync(temp,file);break;}catch(error){if(!['EPERM','EBUSY','EACCES'].includes(error.code)||attempt>=4)throw error;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,25*(attempt+1));}}
 if(process.platform!=='win32'){let dir;try{dir=fs.openSync(path.dirname(file),'r');fs.fsyncSync(dir);}finally{if(dir!==undefined)fs.closeSync(dir);}}
 if(fs.statSync(file).size<=5*1024*1024)oversizedFiles.delete(file);
 else if(!oversizedFiles.has(file)){
  oversizedFiles.add(file);
  process.emitWarning('Arquivo '+path.basename(file)+' acima de 5 MB; planeje arquivamento verificado.');
 }
}
export function jsonStore(name,{validate=()=>{}}={}){
 const file=path.resolve(dataDirectory(),name);
 let cached,signature;
 function read(){
  if(name!=='gincanas.json')return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')):{};
  const stat=fs.statSync(file,{bigint:true,throwIfNoEntry:false});
  if(!stat){cached=signature=undefined;return {};}
  const current=[stat.dev,stat.ino,stat.size,stat.mtimeNs,stat.ctimeNs].join('/');
  if(current!==signature){
   cached=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
   signature=current;
  }
  return cached;
 }
 function commit(key,change,fallback){const data={...read()},previous=structuredClone(data[key]??fallback),value=structuredClone(previous),result=change(value);if(result&&typeof result.then==='function')throw Error('Use transaction para callbacks assíncronos.');validate(value,previous,key);data[key]=value;atomicWriteJson(file,data);const event={file:name,guildId:key,snapshot:structuredClone(value)};queueMicrotask(()=>repositoryEvents.emit('commit',event));return structuredClone(result);}
 return {select:(key,fallback,project)=>structuredClone(project(read()[key]??fallback)),keys:()=>Object.keys(read()),read:(key,fallback)=>structuredClone(read()[key]??fallback),
  change(key,fallback,change){if(active.has(file)||queues.has(file))throw Error('Arquivo ocupado por uma transação; tente novamente.');active.add(file);try{return commit(key,change,fallback);}finally{active.delete(file);}},
  async transaction(key,change,{fallback={},timeoutMs=5000}={}){
   const prior=queues.get(file)||Promise.resolve();let release;const gate=new Promise(resolve=>release=resolve),tail=prior.catch(()=>{}).then(()=>gate);queues.set(file,tail);
   let timer,owned=false;try{await Promise.race([prior.catch(()=>{}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Tempo limite aguardando transação.')),timeoutMs);})]);clearTimeout(timer);active.add(file);owned=true;
    const data={...read()},previous=structuredClone(data[key]??fallback),value=structuredClone(previous);const result=await Promise.race([Promise.resolve().then(()=>change(value)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Tempo limite executando transação.')),timeoutMs);})]);clearTimeout(timer);validate(value,previous,key);data[key]=value;atomicWriteJson(file,data);queueMicrotask(()=>repositoryEvents.emit('commit',{file:name,guildId:key,snapshot:structuredClone(value)}));return structuredClone(result);
   }finally{clearTimeout(timer);if(owned)active.delete(file);release();tail.finally(()=>{if(queues.get(file)===tail)queues.delete(file);});}
  }
 };
}
