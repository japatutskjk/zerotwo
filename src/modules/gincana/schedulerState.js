import {randomUUID} from 'node:crypto';
export const terminalJobs=new Set(['done','skipped','cancelled','repair_required']);
export const jobActive=j=>!terminalJobs.has(j.status);
export function addScheduledJob(event,guildId,{type,dueAt,missionId=null,generation=null,clock='calendar',payload=null,expiresAt=null,actorId=null}){
 event.scheduledJobs??=[];const id=randomUUID(),key=`${guildId}:${event.id}:${type}:${missionId||id}:${generation||id}:${payload?.phase||''}`;
 const job={id,type,guildId,eventId:event.id,missionId,generation,idempotencyKey:key,dueAt:new Date(dueAt).toISOString(),expiresAt:expiresAt?new Date(expiresAt).toISOString():null,clock,payload,actorId,status:'pending',attempts:0,nextAttemptAt:0,createdAt:new Date().toISOString()};event.scheduledJobs.push(job);return job;
}
export function cancelMissionJobs(event,id,reason='Novo calendário confirmado.'){for(const j of event.scheduledJobs||[])if(j.missionId===id&&jobActive(j)){j.status='cancelled';j.lastError=reason;j.remainingMs=null;}}
export function synchronizeClocks(event,{now=Date.now()}={}){
 for(const m of event.missions)if(m.automation&&(['finished','archived'].includes(event.status)||['closed','cancelled'].includes(m.status)))m.automation.enabled=false;
 for(const job of event.scheduledJobs||[]){if(!jobActive(job))continue;const m=event.missions.find(m=>m.id===job.missionId);
  if(['finished','archived'].includes(event.status)||(job.missionId&&(!m||['closed','cancelled'].includes(m.status)))){job.status='cancelled';job.lastError='Evento/missão encerrado.';continue;}
  const pause=event.status==='paused'||!!event.emergency?.active||m?.status==='paused';
  if(pause&&job.status!=='paused'){job.resumeStatus=job.status==='error'?'error':'pending';job.status='paused';job.pausedAt=new Date(now).toISOString();if(job.clock==='remaining')job.remainingMs=Math.max(0,Date.parse(job.dueAt)-now);}
  else if(!pause&&job.status==='paused'){if(job.clock==='remaining'){const oldDue=Date.parse(job.dueAt),due=now+job.remainingMs,shift=due-oldDue;job.dueAt=new Date(due).toISOString();if(job.expiresAt)job.expiresAt=new Date(Date.parse(job.expiresAt)+shift).toISOString();if(m&&job.type==='mission_open')m.opensAt=job.dueAt;if(m&&job.type==='mission_close')m.closesAt=job.dueAt;}job.status=job.resumeStatus||'pending';job.remainingMs=null;job.nextAttemptAt=0;job.pausedAt=null;}
 }
}
