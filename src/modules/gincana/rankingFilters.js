import {teamPoints} from '../../services/gincanaService.js';
import {isRankingFrozen} from './rankingService.js';
import {userError} from '../../services/chatPrompt.js';
export function ledgerRanking(event,{day,missionId,timeZone='America/Sao_Paulo',admin=false}={}){
 const totals=new Map(),names=new Map();let count=0,unverifiable=0;
 let formatter;try{formatter=new Intl.DateTimeFormat('en',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});}catch{throw userError('Fuso horário inválido na configuração.');}
 const dateKey=value=>{const p=formatter.formatToParts(new Date(value));const n=Object.fromEntries(p.map(v=>[v.type,v.value]));return `${n.year}-${n.month}-${n.day}`;};
 const allTeams=value=>[...(value?.teams||[]),...(value?.deletedTeams||[])];
 const awards=(value,id)=>value?.missions?.find(m=>m.id===id)?.awards||[];
 const earned=(values,id)=>values.filter(a=>a.teamId===id&&!a.reversedAt).reduce((n,a)=>n+a.points,0);
 for(const tx of event?.transactions||[]){
  if(!tx.at||Number.isNaN(Date.parse(tx.at))){unverifiable++;continue;}
  if(!admin&&isRankingFrozen(event)&&!Number.isSafeInteger(tx.version)){unverifiable++;continue;}
  if(!admin&&isRankingFrozen(event)&&(tx.version||0)>(event.scoreboard?.renderedVersion??-1))continue;
  if(day&&dateKey(tx.at)!==day)continue;
  if(missionId&&JSON.stringify(tx.before?.missions?.find(m=>m.id===missionId)?.awards)===JSON.stringify(tx.after?.missions?.find(m=>m.id===missionId)?.awards))continue;
  if(!tx.before?.teams||!tx.after?.teams||!tx.before.scores||!tx.after.scores){unverifiable++;continue;}
  let changed=false;
  const ids=new Set((missionId?[...allTeams(tx.before),...allTeams(tx.after)]:[...tx.before.teams,...tx.after.teams]).map(t=>t.id));
  if(missionId&&[...(tx.before.missions||[]),...(tx.after.missions||[])].some(m=>m.awards?.some(a=>!Number.isSafeInteger(a.points)))){unverifiable++;continue;}
  let ambiguous=false;
  for(const id of ids){
   const a=(missionId?allTeams(tx.before):tx.before.teams).find(t=>t.id===id),b=(missionId?allTeams(tx.after):tx.after.teams).find(t=>t.id===id);
   const delta=missionId?earned(awards(tx.after,missionId),id)-earned(awards(tx.before,missionId),id):(b?teamPoints(tx.after,b):0)-(a?teamPoints(tx.before,a):0);
   if(delta&&missionId){const totalAwards=v=>(v.missions||[]).reduce((n,m)=>n+earned(m.awards||[],id),0);if(totalAwards(tx.after)-totalAwards(tx.before)!==(b?.bonus||0)-(a?.bonus||0)){ambiguous=true;continue;}}
   if(delta){totals.set(id,(totals.get(id)||0)+delta);names.set(id,b||a);changed=true;}
  }
  if(ambiguous)unverifiable++;
  if(changed)count++;
 }
 return{rows:[...totals].map(([id,points])=>({id,number:names.get(id).number,name:names.get(id).name,points})).sort((a,b)=>b.points-a.points||a.number-b.number),count,unverifiable,label:missionId?'Variação de bônus por missão (lançamentos comprovados).':'Variação líquida auditada no dia; inclui estornos e mudanças de integrantes.'};
}
