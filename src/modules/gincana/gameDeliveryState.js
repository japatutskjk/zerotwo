import {randomUUID} from 'node:crypto';
import {sealPrivateResponse,validPrivateResponse} from './privateResponseVault.js';

export function enqueueGameEffect(e,gid,type,key,extra={}){let task=e.outbox.find(t=>t.key===key);if(!task){task={id:randomUUID(),key,type,guildId:gid,eventId:e.id,attempts:0,...extra};e.outbox.push(task);}task.revision=(task.revision||0)+1;if(task.status!=='processing'){task.status='pending';task.nextAttemptAt=0;}return task;}
export function synchronizeGameDelivery(e,old,gid){
 if(e.gincanaFlowVersion!==1)return;
 for(const m of e.missions.filter(m=>m.engineVersion===3)){
  const before=old?.missions?.find(v=>v.id===m.id);
  if(['open','paused'].includes(m.status)&&!['finished','archived'].includes(e.status)){
   e.gameRooms??={};e.gameRooms[m.id]??={ownerKey:`${gid}:${e.id}:${m.id}`,generation:randomUUID(),channelId:null,phase:'pending',claim:null};
   if(!before||!['open','paused'].includes(before.status))enqueueGameEffect(e,gid,'game_room_sync',`game-room:${e.id}:${m.id}`,{missionId:m.id});
  }
  if((['closed','cancelled'].includes(m.status)||['finished','archived'].includes(e.status))&&e.gameRooms?.[m.id]&&e.gameRooms[m.id].phase!=='deleted'&&(!before||before.status!==m.status||old?.status!==e.status))enqueueGameEffect(e,gid,'game_room_delete',`game-room-delete:${e.id}:${m.id}`,{missionId:m.id});
 }
}
export function queueGameReceipt(e,gid,m,{userId,teamId,kind,body,ctx,correct=null}){
 if(e.gincanaFlowVersion!==1)return;
 e.gameReceipts??=[];const operationId=ctx.operationId||ctx.receiptId;
 const prior=operationId&&e.gameReceipts.find(r=>r.operationId===operationId&&r.missionId===m.id);if(prior)return prior.id;
 const id=randomUUID(),receipt={id,guildId:gid,eventId:e.id,missionId:m.id,userId,teamId,kind,correct,operationId:operationId||id,at:new Date(ctx.now??Date.now()).toISOString(),sealed:sealPrivateResponse(gid,e.id,String(body))};e.gameReceipts.push(receipt);
 enqueueGameEffect(e,gid,'game_response',`game-response:${e.id}:${id}`,{missionId:m.id,receiptId:id,actorId:userId});return id;
}
export function validateGameDelivery(e,old,gid){
 const ids=new Set();for(const r of e.gameReceipts||[]){if(ids.has(r.id)||r.guildId!==gid||r.eventId!==e.id||!e.missions.some(m=>m.id===r.missionId&&m.engineVersion===3)||!/^\d{17,20}$/.test(r.userId)||![...e.teams,...e.deletedTeams].some(t=>t.id===r.teamId)||!validPrivateResponse(r.sealed)||!Number.isFinite(Date.parse(r.at)))throw Error('Recibo de mini-jogo inválido.');ids.add(r.id);}
 for(let n=0;n<(old?.gameReceipts?.length||0);n++)if(JSON.stringify(e.gameReceipts?.[n])!==JSON.stringify(old.gameReceipts[n]))throw Error('As respostas recebidas são imutáveis.');
 for(const [id,room]of Object.entries(e.gameRooms||{}))if(!e.missions.some(m=>m.id===id&&m.engineVersion===3)||room.ownerKey!==`${gid}:${e.id}:${id}`||typeof room.generation!=='string'||!['pending','creating','ready','repair_required','deleted'].includes(room.phase)||(room.channelId!=null&&!/^\d{17,20}$/.test(room.channelId)))throw Error('Vínculo de sala de respostas inválido.');
}
