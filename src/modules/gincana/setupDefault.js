import {checkGameContent} from './gameRules.js';
import {randomUUID} from 'node:crypto';
import {readGincanaConfig,setGincanaConfig,ensureGuildDefaults} from '../../services/guildConfig.js';
import {getEvent} from '../../services/gincanaService.js';
import {changeEvents} from '../../services/gincanaStore.js';
import {operation} from './operationContext.js';
import {openFiveGincana,createFiveTeams,prepareFiveGame,FIVE_GAMES,fiveMode} from './gincanaFiveService.js';
import {configureGame,addGameQuestion} from './gameService.js';
import {flushFive,validateFiveResources} from './gincanaFiveDelivery.js';
import {requireSetupOwner,ensureSetupState,createSetupInfrastructure,setupResources,configuredResource,validateSetupChannel} from './setupInfrastructure.js';
import {userError} from '../../services/chatPrompt.js';
import {container,text,payload,MessageFlags} from '../../services/panels.js';
const active=new Set();
const names=['Rubi','Safira','Esmeralda','Ouro','Ametista'];
const questions={quiz:[{prompt:'Quantos dias tem esta gincana?',options:['Três','Cinco','Sete'],answer:1}],treasure:[{prompt:'Primeira pista: ilumina o dia e aquece a Terra. O que é?',answer:'sol',hints:['É uma estrela.']},{prompt:'Segunda pista: aparece à noite e orbita a Terra. O que é?',answer:'lua',hints:['É nosso satélite natural.']}],anagram:[{prompt:'Organize as letras para descobrir o nome desta competição.',answer:'gincana'}]};
export async function prepareDefaultSetup(guild,actorId,{onProgress=async()=>{}}={}){
 if(active.has(guild.id))throw userError('A preparação padrão já está em andamento neste servidor.');active.add(guild.id);
 try{
  await requireSetupOwner(guild,actorId);ensureGuildDefaults(guild.id);ensureSetupState(guild,actorId);
  let e=getEvent(guild.id);if(e&&(!fiveMode(e)||e.status!=='preparation'))throw userError('O padrão de teste exige uma gincana em preparação no modelo atual. Use a configuração manual para preservar a competição em andamento.');
  const save=patch=>operation({actorId,type:'default-setup'},()=>setGincanaConfig(guild.id,patch));
  let c=readGincanaConfig(guild.id);save({setup:{...c.setup,completedAt:null},enabled:true,gincanaFlowVersion:1,maxMembersPerTeam:5,registration:{...c.registration,limit:25,waitlistEnabled:true,groupsEnabled:false},teamProvisioning:{...c.teamProvisioning,enabled:true},leaderCapabilities:['submission.create','representative.assign','replacement.request','team.notice','team.members.view','team.stats.view'],viceCapabilities:['submission.create','team.notice','team.members.view','team.stats.view'],representativeSubmissions:true,scheduler:{...c.scheduler,enabled:true},announcements:{...c.announcements,enabled:true},presenterIds:c.presenterIds?.length?c.presenterIds:[actorId]});
  await onProgress('1/4 · Criando ou validando os canais deste servidor.');
  await createSetupInfrastructure(guild,actorId);
  await requireSetupOwner(guild,actorId);
  const ctx=()=>({actorId,admin:true,owner:true,operationId:'default:'+randomUUID()});
  if(!e){openFiveGincana(guild.id,'Gincana de teste • Zero Two',ctx());e=getEvent(guild.id);}
  await onProgress('2/4 · Preparando cinco equipes, cargos e canais privados.');
  const missing=5-e.teams.length;if(missing<0)throw userError('Esta gincana tem mais de cinco equipes. Revise pelo painel.');
  const used=new Set(e.teams.map(t=>t.name.toLocaleLowerCase('pt-BR'))),available=names.filter(n=>!used.has(n.toLocaleLowerCase('pt-BR')));
  if(missing)createFiveTeams(guild.id,e.id,available.slice(0,missing),ctx());
  await flushFive(guild);await validateFiveResources(guild,e.id);
  await onProgress('3/4 · Preparando os cinco dias e desafios de exemplo.');
  for(const spec of FIVE_GAMES){await requireSetupOwner(guild,actorId);const before=getEvent(guild.id);if(before.id!==e.id||before.status!=='preparation')throw userError('A gincana mudou durante a preparação. Reabra o assistente.');const prior=before.days.find(d=>d.number===spec.day)?.gameId,id=prepareFiveGame(guild.id,e.id,spec.key,ctx()),m=getEvent(guild.id).missions.find(m=>m.id===id);
   // Existing authored content is preserved; complete only missing example questions.
   if(m.status==='draft'&&(!prior||(questions[spec.kind]?.length&&!m.game.questions.length)||(m.defaultExample&&m.game.questions.length<(questions[spec.kind]?.length||0)))){
    operation({actorId,type:'default-game'},()=>changeEvents(guild.id,es=>{es.find(v=>v.id===e.id).missions.find(v=>v.id===id).defaultExample=true;}));
    if(!prior||!m.game.questions.length)configureGame(guild.id,e.id,id,{seconds:spec.kind==='bingo'?900:300,placements:[30,20,10,5,0],rules:'Desafio de teste. Clique em Participar no painel publicado. A apresentação abre o jogo quando todos estiverem prontos.'},ctx());
    for(const q of (questions[spec.kind]||[]).slice(m.game.questions.length))addGameQuestion(guild.id,e.id,id,q,ctx());
   }
  }
  for(const m of getEvent(guild.id).missions.filter(m=>FIVE_GAMES.some(spec=>getEvent(guild.id).days.find(d=>d.number===spec.day)?.gameId===m.id)))checkGameContent(m);
  await onProgress('4/4 · Conferindo recursos e salvando a conclusão.');
  c=readGincanaConfig(guild.id);for(const d of setupResources)await validateSetupChannel(guild,d.key,configuredResource(c,d.key));await validateFiveResources(guild,e.id);await requireSetupOwner(guild,actorId);
  operation({actorId,type:'default-setup-complete'},()=>changeEvents(guild.id,list=>{const target=list.find(v=>v.id===e.id);if(!target||target.status!=='preparation')throw userError('A gincana mudou. Execute novamente para validar.');target.testSetup={enabled:true,preparedBy:actorId};}));
  c=readGincanaConfig(guild.id);save({setup:{...c.setup,completedAt:new Date().toISOString(),validatedBy:actorId,defaultEventId:e.id}});
  return getEvent(guild.id);
 }finally{active.delete(guild.id);}
}
export async function runDefaultSetup(message){
 await requireSetupOwner(message.guild,message.author.id);
 const progress=await message.reply({content:'Preparando o padrão de teste neste servidor…',allowedMentions:{parse:[],repliedUser:false}});
 try{await prepareDefaultSetup(message.guild,message.author.id,{onProgress:content=>progress.edit({content,allowedMentions:{parse:[]}})});}catch(error){await progress.edit({content:'A preparação não foi concluída. Os passos já salvos foram preservados; corrija a pendência informada e execute o comando novamente.',allowedMentions:{parse:[]}});throw error;}
 const box=container('# ⚙️ Configuração de teste concluída');box.addTextDisplayComponents(text('> Cinco equipes, cargos, canais e cinco jogos preparados. Os avisos automáticos estão ativos.\n\n**Agora:**\n1. `zero.gincana inscricao publicar` — receber inscrições.\n2. `zero.gincana` → Equipes — adicionar pessoas e definir líderes.\n3. `zero.gincana` → Dias — publicar cada mini-jogo.\n4. Após as inscrições, iniciar a gincana e abrir o jogo.\n\n-# Modo de teste: os apresentadores configurados podem conduzir os cinco dias; não exige cinco pessoas distintas. Participantes e líderes continuam sendo escolhidos por você. Os desafios usam conteúdo de exemplo, editável antes da abertura.'));
 await progress.edit({content:null,...payload(box),flags:MessageFlags.IsComponentsV2});
}
