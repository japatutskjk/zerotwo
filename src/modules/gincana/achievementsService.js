import {randomUUID} from 'node:crypto';
import {proofHash} from './championRules.js';
import {recognitionWrite} from './recognitionDomain.js';
import {userError} from '../../services/chatPrompt.js';
export const ACHIEVEMENTS=Object.freeze({investigator:'Investigador',meme_master:'Mestre dos Memes',outstanding:'Participante Destaque',veteran:'Veterano'});
export function achievementCandidates(e,events=[]){
 const rows=[],activity=new Map(),add=(uid,code,proof)=>{if(!uid)return;rows.push({userId:uid,code,label:ACHIEVEMENTS[code],proof,proofHash:proofHash(proof)});};
 for(const m of e.missions||[]){
  const official=(e.submissions||[]).filter(s=>s.missionId===m.id&&s.status==='approved');
  for(const s of official){if(!m.result&&m.type!=='treasure')continue;const set=activity.get(s.actorId)||new Set();set.add(m.id);activity.set(s.actorId,set);
   if(m.type==='investigation'&&m.result?.placements.some(p=>p.teamId===s.teamId))add(s.actorId,'investigator',{missionId:m.id,submissionId:s.id,resultId:m.result.id});
   if(m.type==='creative'&&m.result?.placements.some(p=>p.teamId===s.teamId&&p.place===1))add(s.actorId,'meme_master',{missionId:m.id,submissionId:s.id,resultId:m.result.id});
  }
  if(m.result)for(const v of m.game?.entries||[])if(v.kind==='answer'&&v.correct||v.kind==='memory'&&v.match||v.kind==='bingo-claim'){const set=activity.get(v.actorId)||new Set();set.add(m.id);activity.set(v.actorId,set);}
  if(m.result)for(const r of m.arena?.rounds||[])if(r.status==='closed')for(const v of r.rulings||[])if(v.score>0&&v.representativeId){const set=activity.get(v.representativeId)||new Set();set.add(m.id);activity.set(v.representativeId,set);}
 }
 for(const [uid,set]of activity)if(set.size>=3)add(uid,'outstanding',{missions:[...set].sort(),criterion:'three_distinct_validated_missions'});
 const editions=new Map();for(const edition of events){const s=edition.history?.at(-1);if(!s||!['finished','archived'].includes(edition.status))continue;for(const uid of new Set(s.teams.flatMap(t=>t.members))){const proofs=editions.get(uid)||[];proofs.push({eventId:edition.id,snapshotId:s.snapshotId,checksum:s.checksum});editions.set(uid,proofs);}}
 const subjects=new Set([...(e.teams||[]).flatMap(t=>t.members),...(e.history?.at(-1)?.teams||[]).flatMap(t=>t.members)]);for(const uid of subjects){const proofs=editions.get(uid)||[];if(new Set(proofs.map(p=>p.eventId)).size>=2)add(uid,'veteran',{editions:proofs});}
 const unique=new Map();for(const row of rows)if(!unique.has(`${row.code}:${row.userId}`))unique.set(`${row.code}:${row.userId}`,row);return [...unique.values()];
}
export function grantAchievements(gid,eid,ctx){return recognitionWrite(gid,eid,{...ctx,type:'achievement-grant'},(e,r,events)=>{if(e.status==='paused')throw userError('Retome a edição para conceder conquistas.');const source=e,eligible=achievementCandidates(source,events),added=[];for(const row of eligible){const key=`${row.code}:${row.userId}`;if(r.achievements.some(a=>a.key===key))continue;const a={id:randomUUID(),key,...row,revision:e.revision||1,sourceSnapshotId:['finished','archived'].includes(e.status)?e.history.at(-1)?.snapshotId||null:null,at:new Date(ctx.now??Date.now()).toISOString(),actorId:ctx.actorId,operationId:ctx.operationId};r.achievements.push(a);added.push(a.id);}return added;},{ended:true});}
export function revokeAchievement(gid,eid,id,reason,ctx){reason=String(reason||'').trim();if(!reason||reason.length>400)throw userError('Revogação exige motivo privado até 400 caracteres.');return recognitionWrite(gid,eid,{...ctx,type:'achievement-revoke',reason},(e,r)=>{if(!r.achievements.some(a=>a.id===id)||r.revocations.some(v=>v.achievementId===id))throw userError('Conquista inexistente ou já revogada.');r.revocations.push({id:randomUUID(),achievementId:id,reason,actorId:ctx.actorId,at:new Date(ctx.now??Date.now()).toISOString(),operationId:ctx.operationId});},{ended:true});}
