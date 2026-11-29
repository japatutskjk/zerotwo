import {normalizeOperationId} from './operationContext.js';
import {randomUUID} from 'node:crypto';
import {missionWrite,missionIn,getMissionEvent,requireDelivery,requireMissionStaff,awardMission} from './missionDomain.js';
import {matchesAnswer} from './missionTemplates.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {archiveEvidence,removeStagedEvidence} from './evidenceService.js';
import {userError} from '../../services/chatPrompt.js';
const clean=(value,max=400)=>{const s=String(value||'').trim();if(s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))throw userError(`Texto inválido: até ${max} caracteres.`);return s;};
export function submissionsFor(event){return [...(event.submissions||[]),...(event.leadershipSubmissions||[]).filter(old=>!event.submissions?.some(s=>s.legacyId===old.id)).map(old=>({...old,status:'pending',legacyId:old.id,legacy:true}))];}
export function submissionIn(event,input){const s=submissionsFor(event).find(s=>s.id===input||s.protocol===input);if(!s)throw userError('Protocolo não encontrado.');return s;}
export function submitDelivery(gid,eid,missionId,teamId,body,ctx,{now=Date.now(),validationNow=now,evidence=[]}={}){
 body=clean(body);if(!body&&!evidence.length)throw userError('Envie resposta ou evidência.');
 const prior=missionIn(getMissionEvent(gid,eid),missionId),stageBefore=prior.progress?.[teamId]?.stage||0,awarding=prior.type==='treasure'&&matchesAnswer(body,prior.puzzles?.[stageBefore]?.answer);
 return missionWrite(gid,eid,{...ctx,type:awarding?'award':'submission-create'},(event,config)=>{
  const m=missionIn(event,missionId),team=requireDelivery(event,config,m,teamId,ctx,validationNow);event.submissions??=[];
  const records=submissionsFor(event).filter(s=>s.missionId===m.id&&s.teamId===team.id),latest=records.at(-1),type=m.type||'manual';
  if(m.result)throw userError('Resultado já confirmado.');if(['manual','creative'].includes(type)&&latest&&!['changes_requested','rejected'].includes(latest.status))throw userError('Já existe entrega oficial pendente/aprovada; aguarde revisão.');
  const progress=m.progress?.[teamId]||{stage:0,authors:[]},stage=progress.stage||0;
  if(m.requiredStages&&stage>=m.requiredStages)throw userError('Esta equipe já completou a missão.');
  const revision=['manual','creative'].includes(type)&&['changes_requested','rejected'].includes(latest?.status);if(records.filter(s=>s.stage===stage+1||!m.requiredStages).length>=(revision?10:(m.attemptLimit||10)))throw userError('Limite de tentativas atingido.');
  if(type==='creative'&&!evidence.length)throw userError('Missão criativa exige imagem/vídeo no upload privado.');
  const id=randomUUID(),at=new Date(now).toISOString(),record={id,protocol:id,missionId:m.id,teamId,actorId:ctx.actorId,body,stage:stage+1,at,receivedAt:at,receiptId:/^\d{17,20}$/.test(ctx.receiptId||'')?ctx.receiptId:'0',status:'pending',evidence:structuredClone(evidence),reviews:[],previousId:latest?.id||null,appeals:[]};
  if(m.requiredStages){const puzzle=m.puzzles?.[stage];if(!puzzle)throw userError('Gabarito não configurado.');const correct=matchesAnswer(body,puzzle.answer);record.status=correct?'approved':'rejected';record.automatic=true;
   if(correct){const authors=[...new Set([...progress.authors,ctx.actorId])],next=stage+1;if(type==='final'&&authors.length+(m.requiredStages-next)<m.distinctAuthors)throw userError('Distribua as etapas restantes entre três participantes distintos da equipe.');m.progress??={};m.progress[teamId]={stage:next,authors,updatedAt:at};if(type==='treasure')awardMission(event,m,teamId,m.points,ctx,{stageId:puzzle.id,now});if(next===m.requiredStages){record.complete=true;record.completedAt=at;}}
  }
  event.submissions.push(record);return id;
 });
}
export async function submitWithEvidence(gid,eid,missionId,teamId,body,files,ctx,{now=Date.now(),fetcher=globalThis.fetch,clock=Date.now,revalidate=async()=>ctx}={}){
 const before=getMissionEvent(gid,eid),duplicate=before?.operations?.[normalizeOperationId(ctx.operationId)];if(duplicate)return duplicate.result;const m=missionIn(before,missionId);requireDelivery(before,readGincanaConfig(gid),m,teamId,ctx,now);
 const evidence=await archiveEvidence(gid,eid,files,{fetcher,maxFileBytes:m.maxFileBytes||8*1024*1024,maxFiles:m.maxFiles||2});
 try{const fresh=await revalidate(),duplicate=getMissionEvent(gid,eid)?.operations?.[normalizeOperationId(ctx.operationId)];if(duplicate){removeStagedEvidence(evidence);return duplicate.result;}return submitDelivery(gid,eid,missionId,teamId,body,{...ctx,...fresh},{now,validationNow:clock(),evidence});}catch(error){removeStagedEvidence(evidence);throw error;}
}
function editableRecord(event,id){event.submissions??=[];let r=event.submissions.find(s=>s.id===id||s.protocol===id);if(!r){const old=submissionIn(event,id);r={...structuredClone(old),legacy:false,legacyId:old.legacyId||old.id,reviews:[],appeals:[],evidence:[]};event.submissions.push(r);}return r;}
export function evaluateDelivery(gid,eid,protocol,decision,values,reason,ctx,{now=Date.now(),expected}={}){
 requireMissionStaff(ctx);reason=clean(reason);if(!reason||!['approved','rejected','changes_requested'].includes(decision))throw userError('Avaliação exige decisão e justificativa privada.');
 const sourceMission=missionIn(getMissionEvent(gid,eid),submissionIn(getMissionEvent(gid,eid),protocol).missionId);
 return missionWrite(gid,eid,{...ctx,type:decision==='approved'&&(!sourceMission.type||sourceMission.type==='manual')?'award':'submission-evaluate',reason,reasonPrivate:true},event=>{
  if(expected!==undefined&&JSON.stringify(submissionIn(event,protocol))!==expected)throw userError('Entrega mudou; reabra a avaliação.');const r=editableRecord(event,protocol),m=missionIn(event,r.missionId);if(event.status!=='running'||!['open','closed'].includes(m.status)||m.result||r.automatic)throw userError('Avaliação indisponível neste estado/modelo.');if((event.submissions||[]).some(s=>s.previousId===r.id))throw userError('Esta entrega foi substituída por nova revisão.');if(r.status==='approved'&&m.type!=='creative')throw userError('Entrega já aprovada; prêmio exige correção explícita.');
  let evaluation=null;if(decision==='approved'&&m.type==='creative'){const criteria=m.criteria||[{max:5},{max:5},{max:5}];if(!Array.isArray(values)||values.length!==criteria.length||values.some((n,i)=>!Number.isInteger(n)||n<0||n>criteria[i].max))throw userError('Notas inválidas; respeite a ordem e cada intervalo 0–5 (ou máximo configurado).');evaluation={criteria:[...values],total:values.reduce((a,b)=>a+b,0)};}
  if(decision==='approved'&&(!m.type||m.type==='manual'))awardMission(event,m,r.teamId,m.points,ctx,{now});
  r.reviews??=[];r.reviews.push({id:randomUUID(),before:r.status,after:decision,evaluation,reason,actorId:ctx.actorId,at:new Date(now).toISOString(),operationId:ctx.operationId});r.status=decision;r.evaluation=evaluation;return r.id;
 });
}
export function appealDelivery(gid,eid,protocol,reason,ctx,{now=Date.now()}={}){reason=clean(reason);if(!reason)throw userError('Informe a contestação.');return missionWrite(gid,eid,{...ctx,type:'submission-appeal'},(event,config)=>{const r=editableRecord(event,protocol),team=event.teams.find(t=>t.id===r.teamId),m=missionIn(event,r.missionId);if(event.status!=='running'||!team?.members.includes(ctx.actorId)||ctx.actorId!==r.actorId||!['open','closed'].includes(m.status))throw userError('Contestação indisponível para este autor/estado.');if((r.appeals||[]).some(a=>a.status==='pending'))throw userError('Já existe contestação pendente.');(r.appeals??=[]).push({id:randomUUID(),actorId:ctx.actorId,reason,status:'pending',at:new Date(now).toISOString()});});}
export function resolveAppeal(gid,eid,protocol,reason,ctx){requireMissionStaff(ctx);reason=clean(reason);if(!reason)throw userError('Justifique a resposta à contestação.');return missionWrite(gid,eid,{...ctx,type:'submission-appeal-resolve',reason,reasonPrivate:true},event=>{if(event.status!=='running')throw userError('Retome a edição.');const r=editableRecord(event,protocol),a=r.appeals?.findLast(a=>a.status==='pending');if(!a)throw userError('Sem contestação pendente.');Object.assign(a,{status:'answered',response:reason,actorId:ctx.actorId,atResolved:new Date().toISOString()});});}
export function ownMissionProgress(event,m,teamId){const p=m.progress?.[teamId]||{stage:0,authors:[]};return {stage:p.stage,total:m.requiredStages||0,clue:['open','paused','closed'].includes(m.status)?m.puzzles?.[p.stage]?.clue||null:null,extraClues:m.type==='investigation'&&['open','paused','closed'].includes(m.status)?m.extraClues?.slice(0,Math.max(0,(m.releasedClues||1)-1)):[],complete:!!m.requiredStages&&p.stage>=m.requiredStages};}
