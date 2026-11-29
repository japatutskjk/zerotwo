import {readGincanaConfig} from '../../services/guildConfig.js';
export const boardTask=event=>event.outbox?.find(e=>e.type==='scoreboard_render'&&e.eventId===event.id);
export function enqueueScoreboard(event,guildId,{now=Date.now(),immediate=false,reset=false}={}){
 const board=event.scoreboard;if(!board?.enabled)return;
 const cfg=readGincanaConfig(guildId),delay=Math.min(3000,Math.max(1000,cfg.rankingDebounceMs||2000));
 board.desiredVersion=event.version||0;board.freezeOnPause=cfg.rankingFreezeOnPause!==false;
 let task=boardTask(event);
 if(!task){task={id:`scoreboard:${event.id}`,key:`scoreboard:${event.id}`,type:'scoreboard_render',guildId,eventId:event.id,status:'pending',attempts:0,nextAttemptAt:0};event.outbox.push(task);}
 if(task.status==='repair_required'&&!reset)return task;
 const wasError=task.status==='error'||!!board.pendingError,deadline=now+(immediate?0:delay);
 task.status='pending';if(reset){task.attempts=0;task.lastError=null;board.pendingError=null;}task.nextAttemptAt=wasError&&!reset?Math.max(task.nextAttemptAt||0,deadline):deadline;
 return task;
}
