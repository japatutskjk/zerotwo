import {readGincanaConfig} from '../../services/guildConfig.js';
import {randomUUID} from 'node:crypto';
import {changeEvents} from '../../services/gincanaStore.js';
import {activateEvent} from '../../services/gincanaService.js';
import {operation} from './operationContext.js';
import {userError} from '../../services/chatPrompt.js';
export const MYROTH_RULES='Uma pessoa por clã. Trocas após divisão oficial exigem exceção justificada da staff. Liderança não dá administração. Respeite prazos e representantes; entregas no fluxo privado oficial. Proibidos manipulação, cópia, sabotagem, assédio, exposição de dados e ataques. Staff revisa validações e penalidades com contestação. Sem pontos por spam. Respeito à comunidade. Placar final auditado antes de premiar.';
export const myrothPlans=()=>[
 {number:1,date:'2026-11-16',name:'União do Clã',mode:'voice',simultaneous:5,minutes:20,bonus:10},
 {number:2,date:'2026-11-17',name:'Humor de Guerra',mode:'staff_evaluation',placements:[20,15,10,5],criteria:['criatividade','relação com a Myroth','originalidade/execução'],scale:[0,5],submissionsPerTeam:1},
 {number:3,date:'2026-11-18',name:'Arquivo Classificado',mode:'investigation',placements:[30,25,20,15],clues:3},
 {number:4,date:'2026-11-19',name:'Tesouro Perdido',mode:'treasure',stages:3,bonusPerStage:10,placementBonus:0},
 {number:5,date:'2026-11-20',name:'Arena Myroth',mode:'staff_arena',placements:[40,30,20,10],representatives:4,substitutionsBeforeStart:1,games:['Quem sou eu?','Mímica','Quiz Relâmpago','Stop Verbal']},
 {number:6,date:'2026-11-21',name:'O Legado Myroth',mode:'final',placements:[50,40,30,20],stages:5,distinctParticipants:3}
].map(p=>({...p,status:'planned',enabled:false}));
// Called only after the private owner confirmation. No date jobs or executable missions.
export function importMyroth(guildId,ctx){
 if(!ctx.owner||!ctx.confirmed)throw userError('Modelo exige confirmação explícita do dono.');
 const id=operation({...ctx,type:'myroth-template-import',provisioning:true},()=>changeEvents(guildId,events=>{
  if(events.length>=100)throw userError('Limite de 100 edições atingido.');const id=randomUUID();
  events.push({id,name:'Guerra dos Clãs',description:'Edição Myroth · 15–21/11/2026',status:'preparation',createdAt:new Date().toISOString(),scores:{},teams:[['Rubro','#C62838'],['Ônix','#555A65'],['Eclipse','#873ED1'],['Abismo','#247BA0']].map(([name,color],i)=>({id:randomUUID(),number:i+1,name,color,description:'',members:[],leaderId:null,viceId:null,bonus:0})),edition:{template:'myroth',timeZone:'America/Sao_Paulo',openingDate:'2026-11-15',competitiveDates:['2026-11-16','2026-11-21'],phasePlans:myrothPlans(),sportsmanshipMaximum:5,theoreticalScriptMaximum:185,globalPointCap:null,tiebreakCriteria:['final_placement','phase_wins','arena_performance','staff_quiz'],rules:MYROTH_RULES,suggestedChannels:['inscricoes-gincana','ranking-gincana','anuncios-gincana'],automaticJobsEnabled:false},registration:{schemaVersion:1,status:'closed',limit:readGincanaConfig(guildId).registration.limit,opensAt:'2026-11-10T03:00:00.000Z',closesAt:'2026-11-15T02:59:00.000Z',rules:MYROTH_RULES.slice(0,400),entries:[],groups:[],draws:[],nextSequence:1},missions:[]});return id;
 }));operation({...ctx,operationId:ctx.operationId?`${ctx.operationId}:select`:undefined,type:'myroth-template-select'},()=>activateEvent(guildId,id));return id;
}
