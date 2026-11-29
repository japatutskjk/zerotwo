import fs from 'node:fs';import path from 'node:path';import{randomUUID}from'node:crypto';
export function acquireInstanceLock(directory,{heartbeatMs=5000}={}){
 fs.mkdirSync(directory,{recursive:true});const file=path.join(directory,'.writer.lock');
 if(fs.existsSync(file)){
  const original=fs.readFileSync(file,'utf8');let prior;try{prior=JSON.parse(original);}catch{throw Error('Lock inválido: conferir manualmente antes de iniciar.');}
  const pid=typeof prior==='number'?prior:prior.pid;if(!Number.isInteger(pid)||pid<=0)throw Error('PID de lock inválido.');
  if(typeof prior==='object'&&Number.isFinite(Date.parse(prior.heartbeatAt))&&Date.now()-Date.parse(prior.heartbeatAt)<30000)throw Error('Já existe uma instância com heartbeat recente usando esta pasta de dados. Encerre-a antes de iniciar outra.');
  let live=true;try{process.kill(pid,0);}catch(error){live=error.code!=='ESRCH';}
  if(live)throw Error('Já existe uma instância usando esta pasta de dados. Encerre-a antes de iniciar outra.');
  if(fs.readFileSync(file,'utf8')!==original)throw Error('Lock mudou durante a recuperação.');fs.unlinkSync(file);
 }
 const record={pid:process.pid,nonce:randomUUID(),startedAt:new Date().toISOString(),heartbeatAt:new Date().toISOString()};fs.writeFileSync(file,JSON.stringify(record),{flag:'wx'});
 let released=false;const heartbeat=()=>{if(released)return;try{const owner=JSON.parse(fs.readFileSync(file,'utf8'));if(owner.nonce!==record.nonce)throw Error('Lock pertence a outro escritor.');record.heartbeatAt=new Date().toISOString();fs.writeFileSync(file,JSON.stringify(record));}catch{process.emitWarning('Falha no heartbeat da gincana; verificar exclusividade da instância.');}};
 const timer=setInterval(heartbeat,heartbeatMs);timer.unref();
 const release=()=>{if(released)return;released=true;clearInterval(timer);process.removeListener('exit',release);try{if(JSON.parse(fs.readFileSync(file,'utf8')).nonce===record.nonce)fs.unlinkSync(file);}catch{}};
 process.once('exit',release);return{release,heartbeat,record};
}
