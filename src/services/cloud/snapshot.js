import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

export const stores=['config.json','gincanas.json','guild-resets.json'];
const folders=new Set(['evidence','publication-media','private-responses','gincana-arquivo','gincana-exportacoes','backups','command-logs','error-logs']);
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function safeAssetPath(relative){
 const parts=String(relative).split('/');
 if(!folders.has(parts[0])||parts.length<2||parts.some(p=>!p||p==='.'||p==='..'||/[\\:\x00-\x1f]/.test(p)))throw Error('Caminho de arquivo remoto inválido.');
 return parts.join('/');
}
export function captureSnapshot(directory,{knownBlobs=new Set(),hashCache=new Map(),documentCache=new Map()}={}){
 const documents=[],documentHashes=[],files=[];
 const read=file=>{if(fs.lstatSync(file).isSymbolicLink())throw Error('Links não são aceitos no cache do Supabase.');return fs.readFileSync(file);};
 for(const store of stores){
  const file=path.join(directory,store),stat=fs.lstatSync(file,{bigint:true,throwIfNoEntry:false});
  if(!stat){documentCache.delete(store);continue;}
  if(!stat.isFile())throw Error('Documento de persistência inválido.');
  const signature=[stat.dev,stat.ino,stat.size,stat.ctimeNs,stat.mtimeNs].join('/');
  let cached=documentCache.get(store);
  if(cached?.signature!==signature){
   const data=JSON.parse(read(file).toString('utf8').replace(/^\uFEFF/,''));
   if(!data||Array.isArray(data)||typeof data!=='object')throw Error('Documento de persistência inválido.');
   const rows=Object.keys(data).sort().map(key=>({store,key,value:data[key]}));
   cached={signature,rows,hash:digest(JSON.stringify(rows))};
   documentCache.set(store,cached);
  }
  for(const row of cached.rows)documents.push(row);
  if(cached.rows.length)documentHashes.push(cached.hash);
 }
 function walk(relative){const full=path.join(directory,relative),stat=fs.lstatSync(full);if(stat.isSymbolicLink())throw Error('Links não são aceitos no cache do Supabase.');
  if(stat.isDirectory()){for(const name of fs.readdirSync(full).sort())walk(relative+'/'+name);return;}
  if(!stat.isFile()||relative.endsWith('.tmp'))return;
  const name=safeAssetPath(relative);if(stat.size>64*1024*1024)throw Error('Arquivo maior que 64 MiB no cache do Supabase.');
  const signature=`${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`,cached=hashCache.get(name);
  let hash=cached?.signature===signature?cached.hash:null,bytes;
  if(!hash){bytes=read(full);hash=digest(bytes);hashCache.set(name,{signature,hash});}
  if(!knownBlobs.has(hash))bytes??=read(full);
  files.push({path:name,sha256:hash,size:stat.size,...(!knownBlobs.has(hash)?{bytes}:{})});
 }
 for(const folder of [...folders].sort())if(fs.existsSync(path.join(directory,folder)))walk(folder);
 const manifest=files.map(({bytes,...record})=>record);
 return {documents,files,hash:digest(JSON.stringify({documentHashes,files:manifest}))};
}
export async function restoreSnapshot(directory,snapshot,download){
 if(fs.readdirSync(directory).length)throw Error('Restauração exige um cache novo e vazio.');
 const documents=new Map(stores.map(name=>[name,Object.create(null)]));
 for(const row of snapshot.documents){if(!documents.has(row.store)||!/^[0-9]{17,20}$/.test(row.key))throw Error('Registro remoto inválido.');documents.get(row.store)[row.key]=row.value;}
 for(const record of snapshot.files){const relative=safeAssetPath(record.path);if(!/^[a-f0-9]{64}$/.test(record.sha256)||!Number.isSafeInteger(record.size)||record.size<0||record.size>64*1024*1024)throw Error('Manifesto remoto inválido.');
  const bytes=await download(record);if(bytes.length!==record.size||digest(bytes)!==record.sha256)throw Error('Arquivo remoto não passou na verificação de integridade.');
  const target=path.join(directory,relative);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes,{flag:'wx',mode:0o600});
 }
 for(const [name,data] of documents)fs.writeFileSync(path.join(directory,name),JSON.stringify(data,null,2),{flag:'wx',mode:0o600});
}
