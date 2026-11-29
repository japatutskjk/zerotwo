import fs from 'node:fs';import path from 'node:path';import {randomUUID} from 'node:crypto';
import {changeEvents} from '../../services/gincanaStore.js';
import {operation} from './operationContext.js';
import {dataDirectory} from '../../services/jsonStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {statistics,scoreHistory} from './statisticsService.js';
import {recognitionEvent,recognitionWrite} from './recognitionDomain.js';
import {privacyAlias} from './privacyRules.js';
import {bytesHash,scopedFile} from './recognitionFiles.js';
import {userError} from '../../services/chatPrompt.js';
export function csvCell(value){if(value==null)return '"sem dados"';let text=String(value).replaceAll('\0','');if(typeof value==='string'&&/^[\s]*[=+@\-\t\r\n]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';}
const user=(e,id)=>privacyAlias(e,id)||"'"+id;
export function buildCsv(e,kind){let rows;
 if(kind==='equipes')rows=[['clã','nome','integrantes','pessoais','bonus_fixo','total'],...statistics(e).teams.map(t=>[t.number,t.name,t.members,t.personal,t.bonus,t.total])];
 else if(kind==='membros')rows=[['pessoa','clã_atual','saldo_pessoal'],...Object.entries(e.scores).map(([uid,value])=>[user(e,uid),e.teams.find(t=>t.members.includes(uid))?.number??null,value])];
 else if(kind==='conquistas')rows=[['pessoa','conquista','data','revogada'],...(e.recognition?.achievements||[]).map(a=>[user(e,a.userId),a.label,a.at,!!e.recognition.revocations.find(v=>v.achievementId===a.id)])];
 else if(kind==='pontos')rows=[['data','tipo','origem','delta_pessoal','delta_bonus','total_pessoal','total_bonus'],...(e.statistics?.evolution||scoreHistory(e)).map(t=>[t.at,t.type,t.origin,t.personalDelta,t.bonusDelta,t.personalTotal,t.bonusTotal])];
 else throw userError('CSV: equipes, membros, conquistas ou pontos.');
 return {bytes:Buffer.from('\uFEFF'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')+'\r\n','utf8'),rows:rows.length-1};
}
export function exportCsv(gid,eid,kind,ctx){if(!ctx.admin)throw userError('Exportação somente para staff.');const current=recognitionEvent(gid,eid),snapshot=ctx.snapshotId?current?.history.find(s=>s.snapshotId===ctx.snapshotId):null,source=ctx.snapshotId&&snapshot?{...snapshot,recognition:{...current.recognition,achievements:snapshot.achievements||[],revocations:snapshot.achievementRevocations||[]}}:ctx.snapshotId?null:current;if(!source)throw userError('Edição inexistente.');const {bytes,rows}=buildCsv(source,kind),sha256=bytesHash(bytes),now=ctx.now??Date.now(),policy=readGincanaConfig(gid).recognition;
 const record=recognitionWrite(gid,eid,{...ctx,type:'statistics-export'},(e,r)=>{const id=randomUUID(),v={id,kind,rows,sha256,sourceSnapshotId:ctx.snapshotId||null,actorId:ctx.actorId,at:new Date(now).toISOString(),expiresAt:new Date(now+policy.exportRetentionDays*86400000).toISOString(),privacyRevision:r.privacyMasks.length,path:`gincana-exportacoes/${gid}/${eid}/${id}.csv`};r.exports.push(v);return v;},{ended:true,maintenance:true});
 const file=scopedFile(dataDirectory(),artifactPath(gid,eid,record.id));if(fs.existsSync(file)){if(bytesHash(fs.readFileSync(file))!==record.sha256)throw userError('CSV adulterado: gere outro e revise o arquivo.');return record;}
 if(sha256!==record.sha256)throw userError('Fonte mudou desde a solicitação anterior. Gere nova exportação auditada.');fs.mkdirSync(path.dirname(file),{recursive:true});const temp=scopedFile(dataDirectory(),artifactPath(gid,eid,record.id)+'.tmp'),fd=fs.openSync(temp,'w');try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(temp,file);return record;
}
export function readCsv(gid,eid,id,ctx){if(!ctx.admin)throw userError('CSV somente para staff.');const e=recognitionEvent(gid,eid),r=e?.recognition?.exports.find(v=>v.id===id);if(!r||Date.parse(r.expiresAt)<= (ctx.now??Date.now())||r.privacyRevision!==e.recognition.privacyMasks.length)throw userError('Exportação expirada ou privacidade alterada. Gere outra.');let bytes;try{bytes=fs.readFileSync(scopedFile(dataDirectory(),artifactPath(gid,eid,r.id)));}catch{throw userError('Arquivo indisponível; gere nova exportação.');}if(bytesHash(bytes)!==r.sha256)throw userError('CSV diverge da auditoria.');return {record:r,bytes};}
const artifactPath=(gid,eid,id)=>{if(!/^[\w-]+$/.test(gid)||!/^[\w-]+$/.test(eid)||!/^[a-f0-9-]{36}$/.test(id))throw userError('Identidade de artefato inválida.');return `gincana-exportacoes/${gid}/${eid}/${id}.csv`;};
export function purgeExpiredExports(gid,eid,ctx){if(!ctx.confirmed||!ctx.owner)throw userError('Limpeza exige dono e confirmação.');
 const intent=recognitionWrite(gid,eid,{...ctx,type:'export-retention'},(e,r)=>{const now=ctx.now??Date.now(),targets=r.exports.filter(v=>Date.parse(v.expiresAt)<=now||v.privacyRevision!==r.privacyMasks.length).flatMap(v=>[artifactPath(gid,eid,v.id),artifactPath(gid,eid,v.id)+'.tmp']);const row={id:randomUUID(),kind:'export-retention',actorId:ctx.actorId,at:new Date(now).toISOString(),targets};r.history.push(row);return row;},{ended:true,maintenance:true,owner:true});
 const removed=[];for(const relative of intent.targets){const file=scopedFile(dataDirectory(),relative);if(fs.existsSync(file)){if(!fs.lstatSync(file).isFile())throw userError('Artefato não é arquivo regular.');fs.unlinkSync(file);removed.push(relative);}}
 operation({},()=>changeEvents(gid,events=>{const e=events.find(e=>e.id===eid);e.retentionDelivery??={};e.retentionDelivery[intent.id]={status:'done',removed,at:new Date(ctx.now??Date.now()).toISOString()};}));return removed.length;
}
