import {enqueueFiveSignup} from './gincanaFiveState.js';
export {enqueueFiveSignup,enqueueReviewSync} from './gincanaFiveState.js';
import {randomUUID} from 'node:crypto';
import {readEvents,changeEvents} from '../../services/gincanaStore.js';
import {getEvent,cleanName,normalizeName} from '../../services/gincanaService.js';
import {readGincanaConfig,setGincanaConfig} from '../../services/guildConfig.js';
import {operation} from './operationContext.js';
import {userError} from '../../services/chatPrompt.js';
import {createGame} from './gameService.js';
import {effectivePreview,previewTeamRole} from '../../services/permissionPreview.js';

export const FIVE_GAMES=Object.freeze([
 {day:1,key:'quiz',kind:'quiz',name:'Quiz',emoji:'duvida'},
 {day:2,key:'caca',kind:'treasure',name:'Caça às pistas',emoji:'search'},
 {day:3,key:'anagrama',kind:'anagram',name:'Anagrama',emoji:'typing'},
 {day:4,key:'memoria',kind:'memory',name:'Memória',emoji:'read'},
 {day:5,key:'bingo',kind:'bingo',name:'Bingo',emoji:'trofeurosa'},
]);
export const fiveMode=e=>e?.gincanaFlowVersion===1;
const staff=ctx=>{if(!ctx?.admin)throw userError('Somente a administração da gincana pode fazer esta alteração.');};
export function fiveEvent(gid,eid=getEvent(gid)?.id){const e=readEvents(gid).find(e=>e.id===eid);if(!fiveMode(e))throw userError('Abra a gincana primeiro: `zero.gincana abrir <nome>`.');return e;}
const mutable=e=>{if(['finished','archived'].includes(e.status))throw userError('Esta gincana foi encerrada. O painel continua disponível para consulta.');if(e.emergency?.active)throw userError('A gincana está em manutenção. Aguarde a administração.');};
export function fiveWrite(gid,eid,ctx,fn){return operation(ctx,()=>changeEvents(gid,list=>{const e=list.find(v=>v.id===eid);if(!fiveMode(e)||getEvent(gid)?.id!==eid)throw userError('A gincana mudou. Reabra seu painel.');mutable(e);const c=readGincanaConfig(gid);if(!c.enabled)throw userError('A gincana está desativada. O dono pode ativá-la em `zero.config gincana`.');return fn(e,c);}));}
export function openFiveGincana(gid,name,ctx){
 staff(ctx);name=cleanName(name).replace(/^"|"$/g,'');if(!name||name.length>80||/[\p{Cc}]/u.test(name))throw userError('Envie um nome de 1 a 80 caracteres para a gincana.');
 const c=readGincanaConfig(gid);if(!c.enabled&&!ctx.owner)throw userError('O dono precisa ativar a gincana em `zero.config gincana`.');
 const id=operation({...ctx,type:'gincana-open'},()=>changeEvents(gid,list=>{
  if(list.some(e=>!['finished','archived'].includes(e.status)))throw userError('Já existe uma gincana aberta. Use `zero.gincana` para continuar a preparação.');
  const id=randomUUID();list.push({id,name,status:'preparation',createdAt:new Date().toISOString(),teams:[],scores:{},gincanaFlowVersion:1,enrollment:{open:false,publicationEnabled:false,generation:randomUUID(),requests:[]},days:FIVE_GAMES.map(g=>({number:g.day,kind:g.kind,gameId:null}))});return id;
 }));
 operation({type:'gincana-active'},()=>setGincanaConfig(gid,{activeEventId:id,gincanaFlowVersion:1,...(ctx.owner?{enabled:true}:{})}));return id;
}
export function createFiveTeams(gid,eid,names,ctx,limit){
 staff(ctx);if(!Array.isArray(names)||!names.length)throw userError('Informe o nome da equipe.');
 const palette=['#ef5350','#42a5f5','#66bb6a','#ffca28','#ab47bc'];
 return fiveWrite(gid,eid,{...ctx,provisioning:true,type:'gincana-teams-create'},(e,c)=>{
  if(e.status!=='preparation')throw userError('Crie as equipes antes de iniciar a gincana.');
  if(c.teamProvisioning.enabled===false)throw userError('O dono precisa ativar a criação de cargos e canais em `zero.config gincana` → Recursos das equipes → Salvar alterações.');
 if(e.teams.length+names.length>(e.teamCountLimit??5))throw userError('A gincana tem somente cinco equipes.');
  const clean=names.map(n=>cleanName(n).replace(/^equipe\s+/i,''));if(clean.some(n=>!n||n.length>60||/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(n)))throw userError('Use nomes de equipe com 1 a 60 caracteres, em uma linha.');
  const keys=[...e.teams.map(t=>normalizeName(t.name)),...clean.map(normalizeName)];if(new Set(keys).size!==keys.length)throw userError('As cinco equipes precisam ter nomes diferentes.');
  const maxMembers = Number(limit ?? c.maxMembersPerTeam);
  if (!Number.isInteger(maxMembers) || maxMembers < 1 || maxMembers > 50) throw userError('Escolha um limite de 1 a 50 membros por equipe.');
  const ids=[];for(const name of clean){const t={id:randomUUID(),number:e.nextTeamNumber++,name,maxMembers,members:[],leaderId:null,viceId:null,color:palette[e.teams.length],gincanaFlowVersion:1};e.teams.push(t);ids.push(t.id);}return ids;
 });
}
export function publishFiveSignup(gid,eid,ctx,{renew=false}={}){staff(ctx);return fiveWrite(gid,eid,{...ctx,type:'gincana-enrollment-publish'},(e,c)=>{
 if(!['preparation','running'].includes(e.status))throw userError('As inscrições são preparadas antes de iniciar a gincana.');
 if(e.teams.length!==(e.teamCountLimit??5))throw userError('Crie as cinco equipes primeiro. Use `zero.gincana` → Equipes, ou `zero.gincana equipe criar <nome>`.');
 if(e.teams.some(t=>t.provisionStatus!=='ready'||!t.roleId||!t.textChannelId||!t.reviewChannelId))throw userError('Ainda faltam cargos/canais das equipes. Confira a preparação em `zero.gincana` → Equipes.');
 if(!c.registration.channelId)throw userError('Escolha o canal público de inscrições em `zero.gincana canais` → Inscrições → Salvar.');
 const prior=e.outbox.find(t=>t.type==='five_signup'&&t.generation===e.enrollment.generation);if(renew||(prior?.channelId&&prior.channelId!==c.registration.channelId))e.enrollment.generation=randomUUID();
 e.enrollment.open=true;e.enrollment.publicationEnabled=true;enqueueFiveSignup(e,gid);return e.enrollment.generation;
});}
export function setFiveEnrollment(gid,eid,open,ctx){staff(ctx);return fiveWrite(gid,eid,{...ctx,type:'gincana-enrollment-state'},e=>{if(!['preparation','running'].includes(e.status))throw userError('As inscrições podem ser alteradas durante a preparação ou a gincana em andamento.');if(open&&!e.enrollment.publicationEnabled)throw userError('Publique primeiro com `zero.gincana inscricao publicar`.');e.enrollment.open=open;enqueueFiveSignup(e,gid);});}
export function requestFiveTeam(gid,eid,teamId,userId,kind,ctx){return fiveWrite(gid,eid,{...ctx,type:'gincana-team-request'},(e,c)=>{
 if(!['member','leader'].includes(kind)||ctx.actorId!==userId)throw userError('Solicitação inválida.');
 if(!e.enrollment.open||!['preparation','running'].includes(e.status))throw userError('As inscrições da gincana estão fechadas.');
 const team=e.teams.find(t=>t.id===teamId),mine=e.teams.find(t=>t.members.includes(userId));if(!team)throw userError('Selecione uma das cinco equipes.');
 if(mine&&(mine.id!==teamId||kind==='member'))throw userError('Você já faz parte de uma equipe. Consulte seu painel em `zero.gincana`.');
 if(kind==='leader'&&team.leaderId)throw userError('Essa equipe já tem líder. Você pode solicitar entrada como integrante.');
 if(team.members.length>=(team.maxMembers??c.maxMembersPerTeam)&&!team.members.includes(userId))throw userError('Essa equipe está lotada. Escolha outra equipe.');
 const pending=e.enrollment.requests.find(r=>r.userId===userId&&r.status==='pending');if(pending){if(pending.teamId===teamId&&pending.kind===kind)return pending.id;throw userError('Você já tem uma solicitação em análise. Aguarde a resposta antes de escolher outra equipe.');}
 const id=randomUUID();e.enrollment.requests.push({id,userId,teamId,kind,status:'pending',at:new Date().toISOString()});return id;
});}
export function decideFiveRequest(gid,eid,id,accept,ctx){return fiveWrite(gid,eid,{...ctx,provisioning:true,type:'gincana-team-request-decision'},(e,c)=>{
 const r=e.enrollment.requests.find(r=>r.id===id),team=r&&e.teams.find(t=>t.id===r.teamId);if(!r||!team)throw userError('Solicitação indisponível.');
 const leader=effectivePreview(gid,ctx.actorId)?['leader','vice'].includes(previewTeamRole(team,ctx.actorId)):[team.leaderId,team.viceId].includes(ctx.actorId);if(!ctx.admin&&(!leader||r.kind==='leader'))throw userError(r.kind==='leader'?'Somente administradores escolhem os cinco líderes.':'Somente o líder, vice ou um administrador desta gincana pode avaliar a solicitação.');
 if(r.status!=='pending')return {status:r.status,teamId:team.id};
 if(!e.enrollment.open||!['preparation','running'].includes(e.status))throw userError('As inscrições estão fechadas. Um administrador precisa reabri-las antes de aceitar ou recusar pedidos.');
 if(accept){const existing=e.teams.find(t=>t.members.includes(r.userId));if(existing&&existing.id!==team.id)throw userError('A pessoa já entrou em outra equipe.');if(!team.members.includes(r.userId)&&team.members.length>=(team.maxMembers??c.maxMembersPerTeam))throw userError('A equipe está lotada.');if(r.kind==='leader'&&team.leaderId&&team.leaderId!==r.userId)throw userError('A vaga de líder já foi preenchida.');if(!team.members.includes(r.userId))team.members.push(r.userId);if(r.kind==='leader'){if(team.viceId===r.userId)team.viceId=null;team.leaderId=r.userId;for(const other of e.enrollment.requests)if(other.id!==r.id&&other.kind==='leader'&&other.teamId===team.id&&other.status==='pending'){other.status='closed';other.reason='Vaga de líder preenchida.';}}}
 r.status=accept?'accepted':'rejected';r.decidedBy=ctx.actorId;r.decidedAt=new Date().toISOString();return {status:r.status,teamId:team.id,userId:r.userId};
});}
export function prepareFiveGame(gid,eid,key,ctx){staff(ctx);const spec=FIVE_GAMES.find(g=>g.key===key||g.kind===key);if(!spec)throw userError('Escolha Quiz, Caça às pistas, Anagrama, Memória ou Bingo.');const e=fiveEvent(gid,eid),day=e.days.find(d=>d.number===spec.day);if(day.gameId&&e.missions.some(m=>m.id===day.gameId))return day.gameId;const id=createGame(gid,eid,spec.kind,`Dia ${spec.day} • ${spec.name}`,{...ctx,operationId:ctx.operationId?ctx.operationId+':game':undefined});fiveWrite(gid,eid,{...ctx,operationId:ctx.operationId?ctx.operationId+':day':undefined,type:'gincana-game-day'},event=>{event.days.find(d=>d.number===spec.day).gameId=id;});return id;}
export function cancelFiveRequest(gid,eid,id,ctx){return fiveWrite(gid,eid,{...ctx,type:'gincana-request-cancel'},e=>{const r=e.enrollment.requests.find(r=>r.id===id);if(!r||r.userId!==ctx.actorId)throw userError('Essa solicitação não é sua.');if(r.status==='pending'){r.status='cancelled';r.decidedAt=new Date().toISOString();}return r.status;});}
