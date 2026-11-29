import {randomUUID} from 'node:crypto';
export function enqueueRegistration(event,guildId){
 const panel=event.registrationPanel;if(!panel?.enabled)return;
 panel.desiredVersion=event.version||0;
 const key=`registration-panel:${event.id}:${panel.generation}`;
 let task=event.outbox.find(t=>t.key===key);
 if(!task){task={id:randomUUID(),key,type:'registration_panel',guildId,eventId:event.id,generation:panel.generation,attempts:0};event.outbox.push(task);}
 if(!['processing','repair_required'].includes(task.status)){task.status='pending';task.nextAttemptAt=0;}
}
