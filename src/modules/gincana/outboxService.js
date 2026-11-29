import {jsonStore} from '../../services/jsonStore.js';
const resetJobs=jsonStore('guild-resets.json');
import {reportCommandError} from '../../services/errorReporter.js';
import{readEvents,changeEvents}from'../../services/gincanaStore.js';
import{operation}from'./operationContext.js';
const running=new Set();
export const outboxRunning=gid=>running.has(gid);
export function mutateEffect(guildId,key,apply){return operation({},()=>changeEvents(guildId,events=>{const effect=events.flatMap(e=>e.outbox||[]).find(e=>e.key===key);if(effect)apply(effect);}));}
export function recoverOutbox(guildId){if(resetJobs.read(guildId,{}).status==='running')return;changeEvents(guildId,events=>{for(const event of events)for(const item of event.outbox||[])if(item.status==='processing'){item.status='pending';item.reconcile=true;item.nextAttemptAt=0;}});}
export async function processOutbox(guildId,handlers,{now=Date.now(),limit=10}={}){
 if(running.has(guildId)||resetJobs.read(guildId,{}).status==='running')return;running.add(guildId);
 try{const items=readEvents(guildId).flatMap(e=>e.outbox||[]).filter(item=>['pending','error','waiting_config'].includes(item.status)&&item.nextAttemptAt<=now&&handlers[item.type]).slice(0,limit);
  for(const item of items){await new Promise(resolve=>setImmediate(resolve));mutateEffect(guildId,item.key,e=>{e.status='processing';e.attempts++;e.claimedAt=new Date(now).toISOString();});
   try{const result=await handlers[item.type]({...item,attempts:item.attempts+1});mutateEffect(guildId,item.key,e=>{e.status=result?.skipped?'skipped':result?.waiting?'waiting_config':result?.repair?'repair_required':result?.pending?'pending':'done';e.messageId=result?.messageId||e.messageId||null;e.lastError=result?.repair?'Confirmação externa incerta; revisão necessária.':null;e.nextAttemptAt=result?.waiting?now+30000:result?.pending?(result.nextAttemptAt||now+1000):0;e.completedAt=e.status==='done'?new Date(now).toISOString():null;if(result?.resetAttempts)e.attempts=0;});}
   catch(error){const event=readEvents(guildId).find(e=>e.id===item.eventId),tx=event?.transactions.find(t=>t.id===item.transactionId||t.operationId===item.operationId);void reportCommandError(error,{guildId,channelId:item.channelId,actorId:item.actorId||tx?.actorId,actorName:tx?.actorName},{command:'gincana',commandUsed:tx?.command,action:item.type,operationId:item.operationId||item.key});mutateEffect(guildId,item.key,e=>{if(e.status==='repair_required')return;e.status=e.attempts>=5?'repair_required':'error';e.lastError='Falha de entrega externa; conferir permissões e disponibilidade.';const retry=Math.max(1000,(Number(error.retry_after||error.retryAfter)||0)*1000);e.nextAttemptAt=Math.max(now,Date.now())+Math.max(retry,Math.min(300000,1000*2**Math.min(e.attempts,8)));});}
  }
 }finally{running.delete(guildId);}
}
