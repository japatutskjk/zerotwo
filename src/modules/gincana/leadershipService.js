import {submitDelivery} from './submissionService.js';
import {randomUUID,createHash} from 'node:crypto';
import {changeEvents,readEvents} from '../../services/gincanaStore.js';
import {getEvent,findTeam,ownTeam,teamPoints} from '../../services/gincanaService.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {operation,operationContext} from './operationContext.js';
import {can,leadershipRole} from './capabilities.js';
import {userError} from '../../services/chatPrompt.js';
export const leadershipFingerprint=t=>JSON.stringify({id:t.id,members:t.members,leaderId:t.leaderId||null,viceId:t.viceId||null});
const clean=(value,max=400)=>{const s=String(value||'').trim();if(!s||s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))throw userError(`Preencha o texto com até ${max} caracteres.`);return s;};
function mutate(guildId,eventId,ctx,fn,{provisioning=false}={}) {
  return operation({...operationContext.getStore(),...ctx,provisioning},()=>changeEvents(guildId,events=>{
    const event=events.find(e=>e.id===eventId);if(!event||getEvent(guildId)?.id!==eventId)throw userError('O evento corrente mudou. Abra o painel novamente.');
    if(['finished','archived'].includes(event.status))throw userError('Evento encerrado: somente leitura.');
    if(event.emergency?.active)throw userError('Gincana em manutenção.');
    const config=readGincanaConfig(guildId);if(!config.enabled)throw userError('A gincana está desativada.');
    return fn(event,config);
  }));
}
function requireCap(event,config,ctx,teamId,action,mission,now) {
  const team=findTeam(event,teamId);
  if(!can({action,event,team,userId:ctx.actorId,admin:ctx.admin===true,config,mission,now}))throw userError('Capacidade indisponível, equipe/estado alterado ou autorização revogada.');
  return team;
}
export function assignLeadership(guildId,eventId,teamId,slot,userId,ctx) {
  if((ctx.admin!==true&&!(ctx.leaderNomination&&slot==='vice'))||!['leader','vice'].includes(slot))throw userError('Somente a staff pode nomear ou remover liderança.');
  return mutate(guildId,eventId,{...ctx,type:'leadership-assign'},event=>{
    const team=findTeam(event,teamId);
    if(ctx.leaderNomination&&team.leaderId!==ctx.actorId)throw userError('Somente o líder da equipe pode designar o vice.');
    if(userId&&!team.members.includes(userId))throw userError('A pessoa precisa pertencer à mesma equipe.');
    if(userId&&team[slot==='leader'?'viceId':'leaderId']===userId)throw userError('Líder e vice devem ser pessoas diferentes.');
    team[slot+'Id']=userId||null;
  });
}
export function assignRepresentative(guildId,eventId,teamId,missionId,userId,ctx,{now=Date.now(),reason}={}) {
  return mutate(guildId,eventId,{...ctx,type:'representative-assign'},(event,config)=>{
    const mission=event.missions.find(m=>m.id===missionId);if(!mission)throw userError('Missão não encontrada.');
    const team=requireCap(event,config,ctx,teamId,'representative.assign',mission,now);
    if(event.status==='paused'||['closed','cancelled'].includes(mission.status))throw userError('Missão/evento não permite representantes.');
    if(!team.members.includes(userId))throw userError('Representante precisa pertencer à mesma equipe.');
    const locked=mission.status!=='draft'||(mission.opensAt&&now>=Date.parse(mission.opensAt));
    if(locked&&(!ctx.admin||!reason))throw userError('Representação bloqueada após início; somente staff com justificativa pode substituir.');
    event.representatives??={};event.representatives[missionId]??={};
    const previous=event.representatives[missionId][team.id];
    event.representativeHistory??=[];event.representativeHistory.push({missionId,teamId:team.id,before:previous||null,userId,actorId:ctx.actorId,at:new Date(now).toISOString(),reason:reason?clean(reason):null});
    event.representatives[missionId][team.id]={userId,actorId:ctx.actorId,at:new Date(now).toISOString()};
  });
}
export function requestReplacement(guildId,eventId,teamId,outgoingId,incomingId,reason,ctx,{now=Date.now()}={}) {
  reason=clean(reason);
  return mutate(guildId,eventId,{...ctx,type:'replacement-request'},(event,config)=>{
    const team=requireCap(event,config,{...ctx,admin:false},teamId,'replacement.request',null,now);
    if(!team.members.includes(outgoingId)||outgoingId===incomingId||event.teams.some(t=>t.members.includes(incomingId)))throw userError('Confira a saída e escolha alguém sem equipe neste evento.');
    event.leadershipRequests??=[];
    if(event.leadershipRequests.filter(r=>r.teamId===team.id&&r.status==='pending'&&Date.parse(r.expiresAt)>now).length>=10)throw userError('Limite de 10 solicitações pendentes por equipe.');
    const id=randomUUID(),record={id,protocol:id.slice(0,12),teamId:team.id,actorId:ctx.actorId,outgoingId,incomingId,reason,status:'pending',expected:leadershipFingerprint(team),at:new Date(now).toISOString(),expiresAt:new Date(now+48*3600000).toISOString()};
    event.leadershipRequests.push(record);return id;
  });
}
export function decideReplacement(guildId,eventId,requestId,decision,ctx,{now=Date.now(),reason=''}={}) {
  if(!ctx.admin||!['approve','deny'].includes(decision))throw userError('Somente a staff pode aprovar ou negar solicitações.');
  return mutate(guildId,eventId,{...ctx,type:'replacement-'+decision},(event,config)=>{
    const request=event.leadershipRequests?.find(r=>r.id===requestId);if(!request||request.status!=='pending'||Date.parse(request.expiresAt)<=now)throw userError('Solicitação encerrada ou expirada.');
    if(event.status==='paused')throw userError('Retome o evento antes de decidir a substituição.');
    if(decision==='approve'){
      const team=findTeam(event,request.teamId);
      if(leadershipFingerprint(team)!==request.expected||!can({action:'replacement.request',event,team,config,userId:request.actorId,now}))throw userError('Equipe, liderança ou capacidade mudou. Solicite uma nova revisão.');
      if(event.teams.some(t=>t.members.includes(request.incomingId)))throw userError('A pessoa de entrada já participa de uma equipe.');
      team.members=team.members.filter(id=>id!==request.outgoingId);team.members.push(request.incomingId);
      if(team.leaderId===request.outgoingId)team.leaderId=null;if(team.viceId===request.outgoingId)team.viceId=null;
      event.scores[request.incomingId]??=0;
    }
    Object.assign(request,{status:decision==='approve'?'approved':'denied',decidedBy:ctx.actorId,decidedAt:new Date(now).toISOString(),decisionReason:reason?clean(reason):''});
    return request.id;
  },{provisioning:decision==='approve'});
}
export function submitText(guildId,eventId,teamId,missionId,body,ctx,{now=Date.now()}={}) {
  if(readEvents(guildId).find(e=>e.id===eventId)?.missions.find(m=>m.id===missionId)?.engineVersion)return submitDelivery(guildId,eventId,missionId,teamId,body,ctx,{now});
  body=clean(body);
  return mutate(guildId,eventId,{...ctx,type:'leadership-submission'},(event,config)=>{
    const mission=event.missions.find(m=>m.id===missionId);
    requireCap(event,config,ctx,teamId,'submission.create',mission,now);
    if(!mission||!can({action:'submission.create',event,config,team:findTeam(event,teamId),mission,userId:ctx.actorId,admin:ctx.admin,now}))throw userError('Missão indisponível para entrega.');
    // Intake only: evaluation/attachments/rewards belong to phase G.
    if(mission.status!=='open'||event.status!=='running'||(mission.opensAt&&now<Date.parse(mission.opensAt))||(mission.closesAt&&now>=Date.parse(mission.closesAt)))throw userError('Entrega fora do período.');
    event.leadershipSubmissions??=[];if(event.leadershipSubmissions.filter(s=>s.teamId===teamId&&s.missionId===missionId).length>=10)throw userError('Limite de 10 protocolos por equipe/missão.');
    const id=randomUUID();event.leadershipSubmissions.push({id,protocol:id.slice(0,12),teamId,missionId,actorId:ctx.actorId,body,at:new Date(now).toISOString(),status:'received'});return id;
  });
}
export function queueTeamNotice(guildId,eventId,teamId,body,ctx,{now=Date.now(),channelId}={}) {
  body=clean(body);
  return mutate(guildId,eventId,{...ctx,type:'leadership-notice'},(event,config)=>{
    const team=requireCap(event,config,ctx,teamId,'team.notice',null,now);
    if(team.provisionStatus!=='ready'||!team.resources?.managed||!team.textChannelId)throw userError('Canal da equipe ainda não está pronto. Peça reparação à staff.');
    if(team.lastNoticeAt&&now-Date.parse(team.lastNoticeAt)<300000)throw userError('Aguarde 5 minutos entre avisos da equipe.');
    team.lastNoticeAt=new Date(now).toISOString();
    const key='team-notice:'+event.id+':'+team.id+':'+(ctx.operationId||randomUUID());
    event.outbox.push({id:randomUUID(),key,type:'team_notice',guildId,eventId,teamId,actorId:ctx.actorId,body,channelId:team.textChannelId,originChannelId:channelId,status:'pending',attempts:0,nextAttemptAt:0,nonce:createHash('sha256').update(key).digest('hex').slice(0,24)});
    return key;
  });
}
export function teamStats(event,team) {
  const values=team.members.map(id=>event.scores[id]||0),sum=values.reduce((a,b)=>a+b,0);
  return {members:values.length,individualTotal:sum,bonus:team.bonus||0,total:teamPoints(event,team),average:values.length?sum/values.length:0};
}
export function ownLeadership(event,userId){return leadershipRole(ownTeam(event,userId),userId);}
