import {Routes} from 'discord.js';
import {getEvent} from '../../services/gincanaService.js';
import {changeEvents} from '../../services/gincanaStore.js';
import {operation} from './operationContext.js';
import {requestScoreboard} from './scoreboardService.js';

const guildId='1488578511563395194',eventId='f63893e6-d4d4-4af3-ab3f-4143467bd8a2';
const results={amarelo:30,verde:12,vermelho:12,azul:6,branco:3};
export async function importMyrothQuiz(client){
 const initial=getEvent(guildId);
 if(initial?.id!==eventId||initial.myrothOpeningQuiz||!client.guilds.cache.has(guildId))return;
 const members=[];
 let after='0';
 while(true){
  const batch=await client.rest.get(Routes.guildMembers(guildId),{query:new URLSearchParams({after,limit:'1000'})});
  members.push(...batch.filter(m=>!m.user.bot));
  if(batch.length<1000)break;
  after=batch.at(-1).user.id;
 }
 operation({actorId:client.user.id,type:'quiz-abertura',operationId:'myroth-quiz-dia-1',provisioning:true},()=>changeEvents(guildId,events=>{
  const e=events.find(e=>e.id===eventId);
  if(!e||e.myrothOpeningQuiz)return;
  if(e.teams.length!==5||new Set(e.teams.map(t=>t.name.toLowerCase())).size!==5)throw Error('Confira as cinco equipes antes de importar o quiz.');
  for(const team of e.teams){
   const points=results[team.name.toLowerCase()];
   if(points===undefined||!team.roleId)throw Error('Equipe ou cargo do quiz não reconhecido.');
   const roster=members.filter(m=>m.roles.includes(team.roleId));
   if(roster.length>team.maxMembers||roster.some(m=>e.teams.filter(t=>m.roles.includes(t.roleId)).length>1))throw Error('Cargos de equipe conflitantes.');
   const leaders=roster.filter(m=>m.roles.includes('1576807282677907506')),vices=roster.filter(m=>m.roles.includes('1577132659568541698'));
   if(leaders.length>1||vices.length>1||leaders.length&&leaders[0].user.id===vices[0]?.user.id)throw Error('Liderança ambígua na equipe '+team.name);
   team.members=roster.map(m=>m.user.id);
   team.leaderId=leaders[0]?.user.id??null;
   team.viceId=vices[0]?.user.id??null;
   team.bonus=(team.bonus||0)+points;
  }
  e.myrothOpeningQuiz={at:new Date().toISOString(),results};
 }));
 requestScoreboard(guildId,eventId);
}

export function importMyrothFestinha(client){
 const event=getEvent(guildId);
 if(event?.id!==eventId||event.myrothFestinha||!client.guilds.cache.has(guildId))return;
 const points={branco:75,amarelo:45,verde:30,vermelho:20,azul:5};
 operation({actorId:client.user.id,type:'festinha-dia-2',operationId:'myroth-festinha-dia-2'},()=>changeEvents(guildId,events=>{
  const e=events.find(v=>v.id===eventId);
  if(!e||e.myrothFestinha)return;
  const names=e.teams.map(t=>t.name.toLowerCase());
  if(new Set(names).size!==5||names.length!==5||names.some(n=>!Object.hasOwn(points,n)))throw Error('Confira as cinco equipes antes de lançar a Festinha.');
  for(const t of e.teams)t.bonus=(t.bonus||0)+points[t.name.toLowerCase()];
  e.myrothFestinha={at:new Date().toISOString(),points};
 }));
 requestScoreboard(guildId,eventId);
}
export function applyMyrothDisqualifications(client){
 const event=getEvent(guildId);
 if(event?.id!==eventId||event.myrothFinalThree||!client.guilds.cache.has(guildId))return;
 const disqualified=new Set(['3e1df47d-b5c0-4928-8fd3-6e745c0f501c','ef014aaa-0fa3-4fd4-9107-7c2f9d5d0585']);
 operation({actorId:client.user.id,type:'desclassificacao',operationId:'myroth-final-tres',provisioning:true},()=>changeEvents(guildId,events=>{
  const e=events.find(x=>x.id===eventId);
  if(!e||e.myrothFinalThree)return;
  const remaining=e.teams.filter(t=>!disqualified.has(t.id));
  if(remaining.length!==3||e.teams.length!==5)throw Error('Equipes da Myroth mudaram antes da desclassificação.');
  const at=new Date().toISOString();
  for(const t of e.teams.filter(t=>disqualified.has(t.id)))e.deletedTeams.push({...t,deletedAt:at,disqualificationReason:'Falta de membros'});
  e.teams=remaining;
  for(const t of remaining)t.maxMembers+=2;
  e.myrothFinalThree={at};e.teamCountLimit=3;
 }));
 requestScoreboard(guildId,eventId);
}
export function importMyrothTalentos(client){
 const active=getEvent(guildId);
 if(active?.id!==eventId||active.myrothTalentos||!client.guilds.cache.has(guildId))return;
 const scores={branco:25,amarelo:15,verde:10};
 operation({actorId:client.user.id,type:'show-de-talentos',operationId:'myroth-show-de-talentos-dia-3'},()=>changeEvents(guildId,events=>{
  const e=events.find(v=>v.id===eventId);
  if(!e||e.myrothTalentos)return;
  const names=e.teams.map(t=>t.name.toLowerCase());
  if(e.teams.length!==3||new Set(names).size!==3||names.some(n=>!Object.hasOwn(scores,n)))throw Error('Equipes do Show de Talentos divergentes.');
  const winner=e.teams.find(t=>t.name.toLowerCase()==='branco');
  if(e.dayAwards?.[3]&&e.dayAwards[3].teamId!==winner.id)throw Error('Resultado do dia 3 divergente.');
  for(const t of e.teams)t.bonus=(t.bonus||0)+scores[t.name.toLowerCase()];
  e.dayAwards??={};e.dayAwards[3]={teamId:winner.id,messages:{'1576801431149744288':'1578231528704577657','1576801461122244628':'1578231535797276722'}};
  e.myrothTalentos={at:new Date().toISOString(),scores};
 }));
 requestScoreboard(guildId,eventId);
}
export function importMyrothGreenDay(client){
 const event=getEvent(guildId);
 if(event?.id!==eventId||event.myrothGreenDay||!client.guilds.cache.has(guildId))return;
 operation({actorId:client.user.id,type:'premio-dia-4',operationId:'myroth-verde-dia-4'},()=>changeEvents(guildId,events=>{
  const e=events.find(v=>v.id===eventId);if(!e||e.myrothGreenDay)return;
  const team=e.teams.find(t=>t.id==='a699e53c-a022-48bb-868a-c7f2fc65ca8a');
  if(!team||e.dayAwards?.[4])throw Error('Confira a equipe e a premiação do dia 4.');
  team.bonus=(team.bonus||0)+50;
  e.dayAwards??={};e.dayAwards[4]={teamId:team.id,messages:{'1576801431149744288':'1578602905672613948','1576801461122244628':'1578602917231861938','1577548794327867513':'1578602923808526437'}};
  e.myrothGreenDay={at:new Date().toISOString(),teamId:team.id,points:50};
 }));
 requestScoreboard(guildId,eventId);
}
