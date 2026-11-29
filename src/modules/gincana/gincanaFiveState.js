import {randomUUID} from 'node:crypto';
const fiveMode=e=>e?.gincanaFlowVersion===1;
const enqueue=(e,gid,type,key,extra={})=>{let task=e.outbox.find(o=>o.key===key);if(!task){task={id:randomUUID(),key,type,guildId:gid,eventId:e.id,attempts:0,nextAttemptAt:0,...extra};e.outbox.push(task);}task.revision=(task.revision||0)+1;if(task.status!=='processing'){task.status='pending';task.nextAttemptAt=0;}return task;};
export function enqueueFiveSignup(e,gid){if(!e.enrollment?.publicationEnabled)return;return enqueue(e,gid,'five_signup',`five-signup:${e.id}:${e.enrollment.generation}`,{generation:e.enrollment.generation});}
export function enqueueReviewSync(e,gid,teamId){return enqueue(e,gid,'five_review_sync',`five-review:${e.id}:${teamId}`,{teamId});}
export function syncFiveFlow(e,previous,gid){
 if(!fiveMode(e))return;
 for(const t of [...e.teams,...e.deletedTeams]){const prior=[...(previous?.teams||[]),...(previous?.deletedTeams||[])].find(p=>p.id===t.id);if(!prior||JSON.stringify([t.name,t.leaderId,t.viceId,t.members,e.deletedTeams.includes(t)])!==JSON.stringify([prior.name,prior.leaderId,prior.viceId,prior.members,!!previous?.deletedTeams?.some(p=>p.id===t.id)]))enqueueReviewSync(e,gid,t.id);}
 for(const r of e.enrollment.requests){if(r.status==='pending'&&!e.teams.some(t=>t.id===r.teamId)){r.status='closed';r.reason='Equipe removida.';}const old=previous?.enrollment?.requests?.find(p=>p.id===r.id);if(!old||old.status!==r.status)enqueue(e,gid,'five_request',`five-request:${e.id}:${r.id}`,{requestId:r.id});}
 if(JSON.stringify([e.status,e.teams,e.enrollment?.open])!==JSON.stringify([previous?.status,previous?.teams,previous?.enrollment?.open]))enqueueFiveSignup(e,gid);
}
