import {createHash} from 'node:crypto';
import {ranking} from './rankingService.js';
export const proofHash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function competitionFingerprint(e){return proofHash({revision:e.revision||1,teams:e.teams.map(t=>({id:t.id,number:t.number,name:t.name,members:t.members,leaderId:t.leaderId,viceId:t.viceId,bonus:t.bonus||0})),scores:e.scores,missions:(e.missions||[]).map(m=>({id:m.id,type:m.type,planNumber:m.planNumber,status:m.status,awards:m.awards,result:m.result})),quiz:e.recognition?.supervisedQuiz||null});}
const phase=(e,n)=>{const expected={2:'creative',3:'investigation',5:'arena',6:'final'}[n];const found=(e.missions||[]).filter(m=>m.planNumber===n&&m.type===expected&&m.status==='closed'&&m.result&&[1,2].includes(m.engineVersion));return found.length===1?found[0]:null;};
function championPreview(e){
 const ranks=ranking(e),criteria=['final_placement','phase_wins','arena_performance','staff_quiz'];
 if(!ranks.length)return {status:'no_teams',teamId:null,inputs:{ranking:[]}};
 let candidates=ranks.filter(r=>r.points===ranks[0].points).map(r=>r.id);const inputs={competitionHash:competitionFingerprint(e),sources:{},ranking:ranks.map(r=>({teamId:r.id,points:r.points})),steps:[]};
 if(candidates.length===1)return {status:'determined',teamId:candidates[0],criterion:'points',inputs};
 if(e.edition?.template!=='myroth')return {status:'determined',teamId:ranks[0].id,criterion:'points_then_fixed_team_number',inputs};
 const pending=missing=>({status:'pending_tiebreak',teamId:null,candidates:[...candidates],criteria,missing,inputs});
 const narrow=(criterion,values,better)=>{const before=[...candidates];let best=values[candidates[0]];for(const id of candidates.slice(1))if(better(values[id],best))best=values[id];candidates=candidates.filter(id=>JSON.stringify(values[id])===JSON.stringify(best));inputs.steps.push({criterion,candidates:before,values,remaining:[...candidates]});return candidates.length===1?{status:'determined',teamId:candidates[0],criterion,criteria,inputs}:null;};
 const final=phase(e,6);if(!final)return pending(['final_placement']);
 inputs.sources.final={missionId:final.id,resultId:final.result.id};
 const finalPlaces=Object.fromEntries(candidates.map(tid=>[tid,final.result.placements.find(p=>p.teamId===tid)?.place??null]));
 let result=narrow('final_placement',finalPlaces,(a,b)=>(a??Infinity)<(b??Infinity));if(result)return result;
 const competitive=[2,3,5,6],missing=competitive.filter(n=>!phase(e,n));if(missing.length)return pending(missing.map(n=>'phase_result_'+n));
 inputs.sources.phases=competitive.map(n=>({phaseNumber:n,missionId:phase(e,n).id,resultId:phase(e,n).result.id}));
 const wins=Object.fromEntries(candidates.map(tid=>[tid,competitive.filter(n=>phase(e,n).result.placements.some(p=>p.teamId===tid&&p.place===1)).length]));
 result=narrow('phase_wins',wins,(a,b)=>a>b);if(result)return result;
 const arena=phase(e,5),performance=Object.fromEntries(candidates.map(tid=>{const p=arena.result.placements.find(p=>p.teamId===tid);return [tid,p?{place:p.place,score:p.score??null}:{place:null,score:null}];}));
 result=narrow('arena_performance',performance,(a,b)=>(a.place??Infinity)<(b.place??Infinity)||a.place===b.place&&(a.score??-Infinity)>(b.score??-Infinity));if(result)return result;
 const reference=e.recognition?.supervisedQuiz,quiz=reference&&(e.missions||[]).find(m=>m.id===reference.missionId);
 if(!quiz?.result||quiz.game?.kind!=='quiz'||quiz.status!=='closed'||quiz.game.settings.placements.some(n=>n!==0)||quiz.awards.some(a=>a.points!==0)||reference.resultHash!==proofHash(quiz.result))return pending(['staff_quiz']);
 if(candidates.some(tid=>!Object.values(quiz.game.participants).some(p=>p.teamId===tid&&!p.withdrawnAt&&!p.revokedAt)))return pending(['quiz_candidates']);
 inputs.sources.quiz={missionId:quiz.id,resultId:quiz.result.id,resultHash:reference.resultHash,supervisedBy:reference.actorId||null,at:reference.at||null};
 const places=Object.fromEntries(candidates.map(tid=>[tid,quiz.result.placements.find(p=>p.teamId===tid)?.place??null]));
 if(Object.values(places).some(v=>v===null))return pending(['quiz_results']);
 result=narrow('staff_quiz',places,(a,b)=>a<b);return result||pending(['quiz_tie']);
}

export function decideChampion(e,{ignoreConfirmation=false}={}){const value=championPreview(e),confirmed=e.recognition?.titleConfirmation;if(!ignoreConfirmation&&confirmed&&confirmed.sourceHash!==competitionFingerprint(e))return {...value,status:"pending_tiebreak",teamId:null,missing:["title_confirmation_changed"],candidates:value.candidates||value.inputs.ranking.filter(r=>r.points===value.inputs.ranking[0]?.points).map(r=>r.teamId)};return value;}
