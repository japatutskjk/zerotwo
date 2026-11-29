import {getEvent} from '../../services/gincanaService.js';
import {changeEvents,readEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {operation} from './operationContext.js';
import {userError} from '../../services/chatPrompt.js';
export const recognitionEvent=(gid,eid)=>readEvents(gid).find(e=>e.id===eid);
export function recognitionState(e){return e.recognition??={schemaVersion:1,achievements:[],revocations:[],findings:[],reviews:[],exports:[],privacyMasks:[],sportsmanship:[],archives:[],history:[]};}
export function recognitionWrite(gid,eid,ctx,fn,{ended=false,maintenance=false,owner=false}={}){
 if(!ctx.admin||owner&&!ctx.owner)throw userError(owner?'Somente o dono do bot/servidor pode autorizar.':'Somente a staff da gincana.');
 return operation({...ctx,now:ctx.now??Date.now(),reasonPrivate:true},()=>changeEvents(gid,events=>{const e=events.find(e=>e.id===eid);if(!e||!readGincanaConfig(gid).enabled)throw userError('Edição indisponível ou gincana desativada.');if(!['finished','archived'].includes(e.status)&&getEvent(gid)?.id!==eid)throw userError('Edição corrente mudou; selecione a edição antes de operar.');if(!ended&&['finished','archived'].includes(e.status))throw userError('Edição encerrada: reabertura explícita do dono antes de alterar competição.');if(!maintenance&&e.emergency?.active)throw userError('Gincana em manutenção.');return fn(e,recognitionState(e),events);}));
}
