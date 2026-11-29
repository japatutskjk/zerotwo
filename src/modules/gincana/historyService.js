import fs from 'node:fs';import path from 'node:path';import {randomUUID} from 'node:crypto';
import {dataDirectory,atomicWriteJson} from '../../services/jsonStore.js';
import {changeEvents,readEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {operation} from './operationContext.js';
import {recognitionWrite,recognitionEvent} from './recognitionDomain.js';
import {proofHash} from './championRules.js';
import {scopedFile,bytesHash} from './recognitionFiles.js';
import {copyEvidenceFiles,verifyEvidenceFiles} from './evidenceBackup.js';
import {verifyData} from './verifyService.js';
import {userError} from '../../services/chatPrompt.js';
export function archiveCandidates(gid,{now=Date.now()}={}){const policy=readGincanaConfig(gid).recognition;return readEvents(gid).filter(e=>['finished','archived'].includes(e.status)&&e.finishedAt&&Date.parse(e.finishedAt)+policy.archiveAfterDays*86400000<=now).map(e=>({eventId:e.id,name:e.name,version:e.version,finishedAt:e.finishedAt}));}
export function requestArchive(gid,eid,ctx){if(!ctx.confirmed)throw userError('Confirme a cópia histórica verificada.');const source=recognitionEvent(gid,eid);if(!source||!['finished','archived'].includes(source.status))throw userError('Arquivar somente edição encerrada.');const payload=structuredClone(source);payload.outbox=[];const sourceHash=proofHash(payload);
 return recognitionWrite(gid,eid,{...ctx,type:'event-archive'},(e,r)=>{const existing=r.archives.find(v=>v.sourceHash===sourceHash);if(existing)return existing.id;const id=randomUUID(),v={id,sourceHash,sourceVersion:source.version,actorId:ctx.actorId,at:new Date(ctx.now??Date.now()).toISOString()};r.archives.push(v);e.outbox.push({id:randomUUID(),key:`archive:${eid}:${id}`,type:'event_archive',guildId:gid,eventId:eid,archiveId:id,payload,status:'pending',attempts:0,nextAttemptAt:0});return id;},{ended:true,maintenance:true,owner:true});
}
export async function deliverArchive(guild,item){const e=recognitionEvent(guild.id,item.eventId),record=e?.recognition?.archives.find(v=>v.id===item.archiveId);if(!record||record.sourceHash!==proofHash(item.payload))throw Error('Fonte de arquivo diverge.');const data={'gincanas.json':{[guild.id]:[item.payload]},'config.json':{}},checked=verifyData(data);if(!checked.ok)throw Error('Fonte histórica inválida.');const relative=`gincana-arquivo/${guild.id}/${e.id}/${record.id}`,file=scopedFile(dataDirectory(),relative+'/evento.json'),manifestFile=scopedFile(dataDirectory(),relative+'/manifest.json');fs.mkdirSync(path.dirname(file),{recursive:true});
 const envelope={schemaVersion:1,guildId:guild.id,eventId:e.id,sourceVersion:record.sourceVersion,sourceHash:record.sourceHash,at:record.at,event:item.payload},bytes=Buffer.from(JSON.stringify(envelope,null,2));
 if(fs.existsSync(file)){if(bytesHash(fs.readFileSync(file))!==bytesHash(bytes))return {repair:true};}else atomicWriteJson(file,envelope);
 const evidence=copyEvidenceFiles(dataDirectory(),path.dirname(file),data);verifyEvidenceFiles(path.dirname(file),data);
 const manifest={schemaVersion:1,eventSha256:bytesHash(bytes),sourceHash:record.sourceHash,evidence:evidence.map(v=>({path:v.path,sha256:v.sha256,bytes:v.size}))};if(fs.existsSync(manifestFile)){if(JSON.stringify(JSON.parse(fs.readFileSync(manifestFile,'utf8')))!==JSON.stringify(manifest))return {repair:true};}else atomicWriteJson(manifestFile,manifest);
 if(JSON.parse(fs.readFileSync(file,'utf8')).sourceHash!==record.sourceHash)throw Error('Verificação do arquivo falhou.');
 const files=[{path:relative+'/evento.json',sha256:bytesHash(fs.readFileSync(file)),bytes:fs.statSync(file).size},{path:relative+'/manifest.json',sha256:bytesHash(fs.readFileSync(manifestFile)),bytes:fs.statSync(manifestFile).size},...evidence.map(v=>({path:relative+'/'+v.path,sha256:v.sha256,bytes:v.size}))];
 operation({},()=>changeEvents(guild.id,es=>{const saved=es.find(v=>v.id===e.id);saved.archiveDelivery??={};saved.archiveDelivery[record.id]={status:'ready',sourceHash:record.sourceHash,files,at:record.at};}));return {};
}
