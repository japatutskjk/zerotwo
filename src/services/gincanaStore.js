import {synchronizeNotifications} from '../modules/gincana/notificationState.js';
import {markCommandChange,currentCommandAudit} from './commandAudit.js';
import {synchronizeGameDelivery} from '../modules/gincana/gameDeliveryState.js';
import {syncFiveFlow} from '../modules/gincana/gincanaFiveState.js';
import {recognitionViewChanges} from '../modules/gincana/recognitionViewState.js';
import {recordReplaySignal} from '../modules/gincana/antifraudService.js';
import {enqueueFinalPrizes} from '../modules/gincana/prizeDelivery.js';
import {synchronizeGames} from '../modules/gincana/gameState.js';
import {synchronizeLive} from '../modules/gincana/liveState.js';
import {synchronizeClocks} from '../modules/gincana/schedulerState.js';
import {domainAnnouncements,queueAnnouncement} from '../modules/gincana/announcementState.js';
import {updateMissionPanels} from '../modules/gincana/missionPublicationState.js';
import {enqueueRegistration} from '../modules/gincana/registrationState.js';
import {rankingProjection} from '../modules/gincana/rankingService.js';
import {enqueueScoreboard} from '../modules/gincana/scoreboardState.js';
import{jsonStore}from'./jsonStore.js';import{randomUUID}from'node:crypto';import{migrateEvent}from'../modules/gincana/migration.js';import{operationContext}from'../modules/gincana/operationContext.js';import{validateEvents,ledgerHash}from'../modules/gincana/integrity.js';
import{readGincanaConfig}from'./guildConfig.js';
const teamIntent=(team,deleted)=>JSON.stringify({name:team.name,members:team.members,color:team.color,description:team.description,repairRevision:team.repairRevision||0,deleted});
const resetJobs=jsonStore('guild-resets.json');
const store=jsonStore('gincanas.json',{validate:validateEvents});
export const readEvents=guildId=>{const events=store.read(guildId,[]);if(events.some(e=>e.schemaVersion!==2||!e.foundationVersion))return store.change(guildId,[],saved=>{saved.forEach(migrateEvent);return structuredClone(saved)});return events;};
export function selectEvents(guildId,project){
 const result=store.select(guildId,[],events=>events.some(e=>e.schemaVersion!==2||!e.foundationVersion)?undefined:project(events));
 return result===undefined?project(readEvents(guildId)):result;
}
export const guildEventsVersion=gid=>selectEvents(gid,events=>events.reduce((sum,e)=>sum+(e.version||0),0));
export function pendingEffects(guildId,handlers,now,limit){
 const select=events=>events.flatMap(event=>event.outbox||[]).filter(item=>
  ['pending','error','waiting_config'].includes(item.status)&&item.nextAttemptAt<=now&&handlers[item.type]
 ).slice(0,limit);
 const items=store.select(guildId,[],events=>
  events.some(e=>e.schemaVersion!==2||!e.foundationVersion)?null:select(events)
 );
 return items??select(readEvents(guildId));
}
export const eventTransaction=(guildId,fn,options={})=>store.transaction(guildId,events=>applyEventChange(guildId,events,fn),{...options,fallback:[]});
export const changeEvents=(guildId,change)=>store.change(guildId,[],events=>applyEventChange(guildId,events,change));
function applyEventChange(guildId,events,change){
 if(resetJobs.read(guildId,{}).status==='running')throw Error('Reset deste servidor em andamento. Aguarde a conclusão.');
 events.forEach(migrateEvent);const context=operationContext.getStore()||{},key=context.operationId;
 if(key)for(const event of events){const result=event.operations[key]||event.operations[key.replace(/^msg:/,'message:')];if(result){if(readGincanaConfig(guildId).recognition.monitorReplays)recordReplaySignal(event,key,context,{now:context.now??Date.now()});return result.result;}}
 const snapshot=e=>JSON.stringify({teams:e.teams,deletedTeams:e.deletedTeams,scores:e.scores,status:e.status,missions:e.missions,name:e.name,description:e.description,reversedTransactions:e.reversedTransactions,representatives:e.representatives,representativeHistory:e.representativeHistory,leadershipRequests:e.leadershipRequests,leadershipSubmissions:e.leadershipSubmissions,submissions:e.submissions,rankingFrozen:e.rankingFrozen,registration:e.registration,edition:e.edition,officialDistribution:e.officialDistribution,transferLocked:e.transferLocked,lastTeamIds:e.lastTeamIds,revision:e.revision,reopenHistory:e.reopenHistory,history:e.history,scheduledJobs:e.scheduledJobs,announcements:e.announcements,emergency:e.emergency,emergencyHistory:e.emergencyHistory,recognition:e.recognition,gincanaFlowVersion:e.gincanaFlowVersion,enrollment:e.enrollment,days:e.days,gameReceipts:e.gameReceipts,notificationPreferences:e.notificationPreferences,notificationCampaigns:e.notificationCampaigns});
 const before=new Map(events.map(e=>[e.id,snapshot(e)]));
 const finalize=result=>{
 const guildVersion=Math.max(0,...events.map(e=>e.guildVersion||0))+1;
 for(const event of events){migrateEvent(event);
  for(const map of Object.values(event.representatives||{}))for(const [teamId,rep]of Object.entries(map)){if(!rep.revokedAt&&!event.teams.find(t=>t.id===teamId)?.members.includes(rep.userId))rep.revokedAt=new Date().toISOString();}
  if(context.provisioning){
   const old=before.has(event.id)?JSON.parse(before.get(event.id)):{teams:[],deletedTeams:[]};
   for(const team of [...event.teams,...event.deletedTeams]){
    const deleted=event.deletedTeams.includes(team),prior=[...old.teams,...old.deletedTeams].find(t=>t.id===team.id);
    if(prior&&teamIntent(prior,old.deletedTeams.includes(prior))===teamIntent(team,deleted))continue;
    team.provisionRevision=(team.provisionRevision||0)+1;team.provisionStatus=context.type==='transfermember'?'transfer_pending':'pending';
    if(!prior&&!deleted)team.resources={ownerKey:`${event.id}:${team.id}`,managed:true};
    const outstanding=event.outbox.filter(e=>e.type==='team_sync'&&e.teamId===team.id&&e.status!=='done');
    event.outbox.push({key:`team-sync:${event.id}:${team.id}:${team.provisionRevision}`,id:randomUUID(),type:'team_sync',operationId:key||`internal:team-sync:${event.id}:${team.id}:${team.provisionRevision}`,guildId,eventId:event.id,teamId:team.id,revision:team.provisionRevision,memberAdds:deleted?[]:[...new Set([...team.members.filter(id=>!prior?.members.includes(id)||old.deletedTeams.includes(prior)),...outstanding.flatMap(e=>e.memberAdds||[])])].filter(id=>team.members.includes(id)),memberRemoves:[...new Set([...(deleted?team.members:(prior?.members||[]).filter(id=>!team.members.includes(id))),...outstanding.flatMap(e=>e.memberRemoves||[])])].filter(id=>deleted||!team.members.includes(id)),editResource:outstanding.some(e=>e.editResource)||!!(prior&&(prior.name!==team.name||prior.color!==team.color||prior.description!==team.description)),repair:(!deleted&&old.deletedTeams.includes(prior))||outstanding.some(e=>e.repair)||!!(team.repairRevision&&team.repairRevision!==(prior?.repairRevision||0)),status:'pending',attempts:0,nextAttemptAt:0});
   }
  }
  if(event.transferLocked){event.lastTeamIds??={};for(const t of event.teams)for(const id of t.members)event.lastTeamIds[id]=t.id;}
  recognitionViewChanges(event,before.has(event.id)?JSON.parse(before.get(event.id)):null,guildId);
  enqueueFinalPrizes(event,before.has(event.id)?JSON.parse(before.get(event.id)):null,guildId);
  syncFiveFlow(event,before.has(event.id)?JSON.parse(before.get(event.id)):null,guildId);
  synchronizeGames(event,before.has(event.id)?JSON.parse(before.get(event.id)):null,{now:context.now??Date.now()});
  synchronizeGameDelivery(event,before.has(event.id)?JSON.parse(before.get(event.id)):null,guildId);
  synchronizeLive(event,before.has(event.id)?JSON.parse(before.get(event.id)):null,{now:context.now??Date.now()});
  synchronizeClocks(event,{now:context.now??Date.now()});
  domainAnnouncements(event,before.has(event.id)?JSON.parse(before.get(event.id)):null,guildId,readGincanaConfig(guildId),{now:context.now??Date.now(),operationId:key,actorId:context.actorId||null});
  const priorStatus=before.has(event.id)?JSON.parse(before.get(event.id)).status:null,announcementConfig=readGincanaConfig(guildId);
  if(event.gincanaFlowVersion===1&&!announcementConfig.announcements?.enabled&&announcementConfig.publicationChannelId&&((priorStatus==='preparation'&&event.status==='running')||(priorStatus&&priorStatus!==event.status&&event.status==='finished')))queueAnnouncement(event,guildId,event.status==='finished'?'event_finish':'event_start',{},announcementConfig,{manual:true,key:`lifecycle:${event.id}:${key||event.version+1}`,now:context.now??Date.now(),actorId:context.actorId||null});
  synchronizeNotifications(event,before.has(event.id)?JSON.parse(before.get(event.id)):null,guildId);
  const after=snapshot(event);if(before.get(event.id)===after)continue;
  markCommandChange({actorId:context.actorId,type:context.type,eventName:event.name});
  event.version=(event.version||0)+1;event.guildVersion=guildVersion;
  const id=context.legacyOperationId||key||randomUUID(),transactionId=randomUUID();
  const tx={id,transactionId,operationId:key||`internal:${transactionId}`,guildId,eventId:event.id,version:event.version,guildVersion,command:currentCommandAudit()?.command,actorName:currentCommandAudit()?.actorName,origin:key?.startsWith('msg:')?'prefix':key?.startsWith('int:')?'interaction':key?.startsWith('job:')?'job':'internal',actorId:context.actorId||null,at:new Date().toISOString(),type:context.type||'legacy-update',reason:context.reason||null,reasonPrivate:context.reasonPrivate===true,target:context.target||null,before:before.has(event.id)?JSON.parse(before.get(event.id)):null,after:JSON.parse(after),previousHash:event.transactions.filter(t=>t.hash).at(-1)?.hash||null};
  tx.hash=ledgerHash(tx);event.transactions.push(tx);if(key)event.operations[key]={transactionId,result};
  const effectKey=`audit:${event.id}:${tx.operationId}`;if(!event.outbox.some(e=>e.key===effectKey))event.outbox.push({key:effectKey,id:randomUUID(),type:'audit',guildId,eventId:event.id,transactionId:tx.id,version:event.version,status:'pending',attempts:0,nextAttemptAt:0});
  if(event.scoreboard?.enabled&&(!tx.before||rankingProjection({...tx.before,missions:tx.before.missions||[]})!==rankingProjection(event)))enqueueScoreboard(event,guildId);
  updateMissionPanels(event,tx.before,guildId);
  if(event.registrationPanel?.enabled)enqueueRegistration(event,guildId);
  const previous=tx.before?.status,config=readGincanaConfig(guildId);
  if(event.gincanaFlowVersion!==1&&!config.announcements?.enabled&&config.publicationChannelId&&((previous==='preparation'&&event.status==='running')||(previous!==event.status&&event.status==='finished')))event.outbox.push({key:`publication:${event.id}:${tx.operationId}`,id:randomUUID(),type:'publication',guildId,eventId:event.id,transactionId:tx.id,operationId:tx.operationId,channelId:config.publicationChannelId,version:event.version,status:'pending',attempts:0,nextAttemptAt:0,description:`${event.name}: evento ${event.status==='finished'?'finalizado':'iniciado'}.`});
 }
 return result;
 };const result=change(events);return result&&typeof result.then==='function'?result.then(finalize):finalize(result);
}
