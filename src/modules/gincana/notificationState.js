import {randomUUID} from 'node:crypto';

export function synchronizeNotifications(e,old,gid){
 if(e.gincanaFlowVersion!==1)return;
 for(const record of e.announcements||[]){
  if(record.test)continue;
  if((old?.announcements||[]).some(a=>a.id===record.id)||e.notificationCampaigns?.[record.id])continue;
  const game=record.missionId&&e.missions.find(m=>m.id===record.missionId&&m.engineVersion===3);
  const recipients=[...new Set(e.teams.flatMap(t=>t.members))].filter(id=>e.notificationPreferences?.[id]?.enabled&&!e.notificationPreferences[id].dmBlockedAt&&(!game||(game.game.participants[id]&&!game.game.participants[id].withdrawnAt&&!game.game.participants[id].revokedAt)));
  e.notificationCampaigns??={};e.notificationCampaigns[record.id]={createdAt:record.at,eligible:recipients.length,queued:recipients.length<=50?recipients.length:0,status:recipients.length>50?'recipient_limit':'queued'};
  if(recipients.length>50)continue;
  for(const userId of recipients){const key=`announcement-dm:${e.id}:${record.id}:${userId}`;if(e.outbox.some(t=>t.key===key))continue;e.outbox.push({id:randomUUID(),key,type:'announcement_dm',guildId:gid,eventId:e.id,announcementId:record.id,userId,actorId:record.actorId||null,createdAt:record.at,status:'pending',attempts:0,nextAttemptAt:0});}
 }
}
export function validateNotifications(e,old){
 for(const [id,p]of Object.entries(e.notificationPreferences||{}))if(!/^\d{17,20}$/.test(id)||typeof p.enabled!=='boolean'||(p.consentAt&&!Number.isFinite(Date.parse(p.consentAt))))throw Error('Preferência de avisos inválida.');
 for(const task of e.outbox.filter(t=>t.type==='announcement_dm'))if(!/^\d{17,20}$/.test(task.userId)||(!task.test&&!e.announcements.some(a=>a.id===task.announcementId)))throw Error('Notificação privada fora do escopo.');
 for(const [id,campaign]of Object.entries(e.notificationCampaigns||{}))if(!e.announcements.some(a=>a.id===id)||!Number.isInteger(campaign.queued)||campaign.queued>50||campaign.queued<0)throw Error('Lote de avisos inválido.');
}
