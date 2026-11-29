import {emojis} from '../../services/emojis.js';
const memoryEmoji={'🍓':'zeroloving','🌙':'zerochibi','🐱':'friends','⭐':'estrela','🎈':'megafone','🍀':'calendario','💎':'diamanterosa','🌸':'espada','❔':'duvida'};
import {openNotificationPreferences} from './notificationPanels.js';
import {repairGameRoom} from './gameRooms.js';
import {addPublicationGallery,withPublicationMedia} from './publicationMedia.js';
import {collectPublicationMedia} from './publicationMediaPrompt.js';
import {setMissionMedia} from './missionMedia.js';
import {stateLabel,kindLabel,dateLabel} from './presentation.js';
import {randomUUID} from 'node:crypto';
import {ContainerBuilder,ModalBuilder,LabelBuilder,TextInputBuilder,TextInputStyle,StringSelectMenuBuilder} from 'discord.js';
import {newSession,getSession,decoratedContainer,footer,text,row,button,payload as rawPayload,privateError,MessageFlags,ButtonStyle} from '../../services/panels.js';
import {getEvent,findTeam} from '../../services/gincanaService.js';
import {readEvents} from '../../services/gincanaStore.js';
import {requireAccess} from './access.js';
import {isGame} from './gameState.js';
import {GAME_TYPES,choiceGame,textGame} from './gameRules.js';
import {gameView} from './gameView.js';
import {createGame,configureGame,addGameQuestion,clearGameQuestions,joinGame,leaveGame,transitionGame,answerGame,revealGameHint,nextGameRound,pickMemory,drawBingo,claimBingo,voteGame,settleGame} from './gameService.js';
import {requestMissionPublication} from './missionPublication.js';
import {correctTypedAward} from './missionEngine.js';
import {openPrivateLive} from './livePanels.js';
import {paginate} from './rankingService.js';
import {short} from './ui.js';
import {userError} from '../../services/chatPrompt.js';

const eventFor=s=>readEvents(s.guildId).find(e=>e.id===s.eventId);
const make=(source,extra={})=>newSession('mj1',{guild:source.guild,guildId:source.guildId,channel:source.channel,channelId:source.channelId,author:source.author||source.user},{eventId:getEvent(source.guildId)?.id,offset:0,detailPage:0,...extra});
const fingerprint=m=>JSON.stringify(m?{id:m.id,status:m.status,kind:m.game.kind,settings:m.game.settings,questions:m.game.questions,roundIndex:m.game.roundIndex,roundClosed:m.game.roundClosed,entryCount:m.game.entries.length,participants:m.game.participants,awards:m.awards,result:m.result}:null);
const select=(s,a,label,options,target='',disabled=false)=>row(new StringSelectMenuBuilder().setCustomId(`${s.kind}:${s.id}:${a}:${target}`).setPlaceholder(label).setDisabled(disabled).addOptions(options));
function finish(box,s){footer(box,s);const raw=box.toJSON(),nodes=[];const scan=c=>{if(c.type===10)nodes.push(c);for(const child of c.components||[])scan(child);};scan(raw);let total=nodes.reduce((n,c)=>n+c.content.length,0);while(total>3900){const node=nodes.filter(c=>c!==nodes.at(-1)&&c.content.length>100).sort((a,b)=>b.content.length-a.content.length)[0];if(!node)break;const len=node.content.length;node.content=node.content.slice(0,Math.max(70,len-(total-3900)-30))+'\n… Consulte outras páginas.';total+=node.content.length-len;}const ref=s.admin&&s.page==='staff'?eventFor(s)?.missions.find(m=>m.id===s.missionId)?.publicationMedia:null;return withPublicationMedia(rawPayload(new ContainerBuilder(raw)),ref,{guildId:s.guildId,eventId:s.eventId});}
export async function openGameEntry(message,extra={}){const a=await requireAccess(message.guild,message.author.id,message.channel,!!extra.adminRequired);if(!getEvent(message.guildId))throw userError('Crie uma edição primeiro.');const s=make(message,{...extra,admin:a.admin}),box=decoratedContainer(s,'## 🎮 Minijogos').addTextDisplayComponents(text('Abra seu painel privado para inscrever-se e jogar. Gabaritos, respostas, cartelas e tabuleiros são protegidos. Staff cria e abre cada jogo explicitamente.')).addActionRowComponents(row(button(s,'open','🔐 Abrir minijogos')));s.message=await message.channel.send({...finish(box,s),flags:MessageFlags.IsComponentsV2});return s;}
export async function openPrivateGames(i,extra={}){const a=await requireAccess(i.guild,i.user.id,i.channel),s=make(i,{...extra,admin:a.admin,private:true}),e=eventFor(s);if(!e)throw userError('Edição não encontrada.');if(!s.missionId)s.missionId=e.missions.filter(m=>isGame(m)&&(!s.kindFilter||m.game.kind===s.kindFilter)).at(-1)?.id;if(e.gincanaFlowVersion===1&&s.admin&&!extra.page)s.page='staff';s.actorTeamId=e.teams.find(t=>t.members.includes(i.user.id))?.id||null;if(s.intent)s.notice='Escolha o jogo e use os controles. Criar, abrir, encerrar, cancelar e confirmar bônus exigem revisão; o prefixo não executa automaticamente.';s.render=body=>i.editReply(body);await i.editReply({...buildGamePanel(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return s;}
export function buildGamePanel(s){const e=eventFor(s);if(!e)throw userError('Edição não encontrada.');const m=e.missions.find(m=>m.id===s.missionId&&(!s.kindFilter||m.game?.kind===s.kindFilter)),box=decoratedContainer(s,'## 🎮 ZERO TWO • MINIJOGOS',`${short(e.name,60)} · ${stateLabel(e.status)}${e.emergency?.active?' · manutenção':''}`);
 if(s.gameHandoff)return finish(box.addTextDisplayComponents(text('Abra os controles próprios deste minijogo.')).addActionRowComponents(row(button(s,'gamehandoff','Abrir minijogo'))),s);
 if(s.notice)box.addTextDisplayComponents(text(short(s.notice,300)));
 if(s.pending)return finish(box.addTextDisplayComponents(text(short(s.pending.summary,1800))).addActionRowComponents(row(button(s,'confirm','✅ Confirmar e salvar',['clearquestions','correct'].includes(s.pending.kind)||['encerrar','cancelar'].includes(s.pending.action)?ButtonStyle.Danger:ButtonStyle.Success),button(s,'cancel','Cancelar'))),s);
 if(e.gincanaFlowVersion===1&&s.admin&&m&&s.page!=='play'&&s.page!=='catalog'&&!s.advanced){
  box.addTextDisplayComponents(text(`**${m.title}** · ${stateLabel(m.status)}
Escolha uma etapa. As alterações só entram em vigor depois da confirmação.`));
  const step=s.page||'staff';
  box.addActionRowComponents(select(s,'staffsection','Etapa do dia',[{value:'staff',label:'1. Preparar',description:'Regras, perguntas e pistas'},{value:'rounds',label:'2. Publicar e apresentar',description:'Inscrições e controle da partida'},{value:'game-results',label:'3. Concluir',description:'Conferir resultado e pontos'},{value:'advanced',label:'Mais opções',description:'Reparar sala, remover imagem e revisar participantes'}]));
  if(step==='rounds'){box.addTextDisplayComponents(text(`**Inscritos:** ${Object.values(m.game.participants).filter(p=>!p.withdrawnAt&&!p.revokedAt).length}/50
Publique o painel, aguarde as inscrições e abra a partida.`));box.addActionRowComponents(row(button(s,'publish','Publicar painel'),button(s,'start','Abrir partida').setDisabled(m.status!=='draft'),button(s,'pause',m.status==='paused'?'Retomar':'Pausar').setDisabled(!['open','paused'].includes(m.status)),button(s,'close','Encerrar').setDisabled(!['open','paused'].includes(m.status))));if(choiceGame(m.game.kind))box.addActionRowComponents(row(button(s,'nextround','Próxima rodada').setDisabled(m.status!=='open')));if(m.game.kind==='bingo')box.addActionRowComponents(row(button(s,'draw','Sortear número').setDisabled(m.status!=='open')));}
  else if(step==='game-results'){const v=gameView(e,m,s.ownerId,{admin:true}),ranking=v.result||v.standings||[];box.addTextDisplayComponents(text(`🏆 **${m.result?'Resultado confirmado':'Prévia da classificação'}**\n${ranking.slice(0,10).map((r,n)=>`${r.place||n+1}º · Equipe #${e.teams.find(t=>t.id===r.teamId)?.number||'?'} · ${r.score} pontos no jogo${m.result?' · '+r.points+' de bônus':''}`).join('\n')||'Ainda não há resultado.'}\n> Encerre a partida antes de confirmar os bônus.`));if(m.awards.length)box.addActionRowComponents(select(s,'awardselect','Prêmio para corrigir',m.awards.slice(0,25).map(a=>({value:a.id,label:`Equipe #${e.teams.find(t=>t.id===a.teamId)?.number||'?'} · ${a.reversedAt?0:a.points} pontos`,description:'Selecionar este prêmio para revisão',default:s.awardId===a.id}))));box.addActionRowComponents(row(button(s,'settle','Confirmar resultado').setDisabled(m.status!=='closed'||!!m.result),button(s,'correct','Corrigir prêmio').setDisabled(!s.awardId)));}
  else{box.addTextDisplayComponents(text(`**Conteúdo preparado:** ${m.game.questions.length} pergunta(s)/pista(s)
**Duração:** ${m.game.settings.seconds}s · **Pontos por acerto:** ${m.game.settings.points}`));box.addActionRowComponents(row(button(s,'settings','Regras e pontos'),...(['memory','bingo'].includes(m.game.kind)?[]:[button(s,'question',m.game.kind==='treasure'?'Adicionar pista':'Adicionar pergunta')]),button(s,'publicimage','Imagem da publicação'),button(s,'policy','Título e regras')));}
  return finish(box,s);
 }
 const part=paginate(e.missions.filter(m=>isGame(m)&&(!s.kindFilter||m.game.kind===s.kindFilter)),s.offset,10);s.offset=part.page;
 if(part.items.length)box.addActionRowComponents(select(s,'mission','Escolher minijogo',part.items.map(m=>({label:`#${m.number} ${m.title}`.slice(0,100),value:m.id}))));
 box.addActionRowComponents(row(button(s,'prev','Anterior').setDisabled(!part.page),button(s,'next','Próxima').setDisabled(part.page===part.pages-1),button(s,'refresh','Atualizar'),button(s,'arena','Arena / voz manual')));
 if(s.page==='catalog'||!m||!isGame(m)){box.addTextDisplayComponents(text('Nenhum jogo selecionado. Escolha um jogo ou crie um rascunho no catálogo.'));if(s.admin)box.addActionRowComponents(select(s,'newKind','Criar tipo de minijogo',Object.entries(GAME_TYPES).filter(([kind])=>(!s.kindFilter||kind===s.kindFilter)&&(e.gincanaFlowVersion!==1||['quiz','treasure','anagram','memory','bingo'].includes(kind))).map(([value,label])=>({value,label}))));return finish(box,s);}
 const v=gameView(e,m,s.ownerId,{admin:s.admin});box.addTextDisplayComponents(text(`**#${m.number} ${short(m.title,80)}** · ${v.label} · ${stateLabel(m.status)}\n${short(v.rules,400)}\nInscritos: ${v.participants}/${e.gincanaFlowVersion===1?50:200} · ${v.settings.seconds}s por rodada/jogo · ${v.settings.points} por acerto · penalidade ${v.settings.penalty}\nBônus por colocação, após confirmar: ${v.settings.placements.join('/')}\n${v.notice||''}`));
 if(['staff','rounds','game-results'].includes(s.page)&&s.admin){
  const list=paginate(v.staff.participants,s.detailPage,10);s.detailPage=list.page;box.addTextDisplayComponents(text(`**Inscrições / representantes** · página ${list.page+1}/${list.pages}\n${list.items.map(p=>`<@${p.userId}> · clã #${e.teams.find(t=>t.id===p.teamId)?.number||'?'} · ${p.revokedAt?'inelegível':p.withdrawnAt?'desistiu':'inscrito'}`).join('\n')||'Nenhum inscrito.'}\nQuestões/etapas configuradas: ${v.staff.questions.length}\n${v.staff.questions.slice(0,3).map((q,i)=>`${i+1}. ${short(q.prompt,100)}`).join('\n')}\nGabaritos não são recuperados em texto. Limpe e configure novamente antes de abrir, se necessário.\nScores internos: ${(v.standings||[]).slice(0,10).map(r=>`#${r.teamNumber}: ${r.score}`).join(' · ')||'sem dados'}\nPrêmios: ${v.staff.awards.length} concessões registradas`));
  box.addActionRowComponents(row(button(s,'detailsPrev','Anterior').setDisabled(!list.page),button(s,'detailsNext','Próxima').setDisabled(list.page===list.pages-1),button(s,'play','Voltar ao jogo')));
  box.addActionRowComponents(select(s,'staffsection','⚙️ Área de gerenciamento',[{value:'staff',label:'🛠️ Preparação: regras e questões'},{value:'rounds',label:'🎲 Partida: rodadas e publicação'},{value:'game-results',label:'🏆 Resultado: revisar e premiar'}]));
  if(s.page==='staff'){
   box.addTextDisplayComponents(text('### 🛠️ Prepare a partida\n> Defina regras e questões. Depois vá para Partida para abrir o jogo.'));
   addPublicationGallery(box,m.publicationMedia);box.addActionRowComponents(row(button(s,'publicimage','🖼️ Imagem da publicação'),...(m.publicationMedia?[button(s,'removepublicimage','Remover imagem')]:[])));box.addActionRowComponents(row(button(s,'settings','⚙️ Regras e pontos'),button(s,'question','➕ Questão / etapa'),button(s,'policy','👥 Participantes')));
   box.addActionRowComponents(row(button(s,'clearquestions','Limpar questões')));
  }else if(s.page==='rounds'){
   box.addTextDisplayComponents(text('### 🎲 Controle da partida\n> Inicie após conferir regras e participantes. Encerrar não concede bônus sozinho.'));
   box.addActionRowComponents(row(button(s,'start','Abrir',ButtonStyle.Success),button(s,'pause',m.status==='paused'?'Retomar':'Pausar'),button(s,'close','Encerrar'),button(s,'cancelgame','Cancelar',ButtonStyle.Danger)));
   const roundControls=[...(['word','who','code'].includes(m.game.kind)?[button(s,'hint','💡 Liberar pista').setDisabled(m.status!=='open'||(m.game.releasedHints||0)>=(m.game.questions[0]?.hints.length||0))]:[]),...(choiceGame(m.game.kind)?[button(s,'nextround','Próxima rodada').setDisabled(m.status!=='open')]:[]),...(m.game.kind==='bingo'?[button(s,'draw','🎱 Sortear número').setDisabled(m.status!=='open')]:[])];if(roundControls.length)box.addActionRowComponents(row(...roundControls));
   box.addActionRowComponents(row(button(s,'publish','📣 Publicar painel'),...(e.gincanaFlowVersion===1?[button(s,'repairroom','🛠️ Reparar sala').setDisabled(!['open','paused'].includes(m.status))]:[])));
  }else{
   box.addTextDisplayComponents(text('### 🏆 Revise o resultado\n> A premiação só é aplicada após confirmar a classificação.'));
   box.addActionRowComponents(row(button(s,'settle','Confirmar resultado'),button(s,'correct','Corrigir prêmio')));
  }

 }else{
  if(m.status==='draft')box.addActionRowComponents(row(button(s,'join',v.registered?'Inscrito':'Inscrever-me').setDisabled(v.registered||e.status==='paused'),button(s,'leave','Desistir da inscrição',ButtonStyle.Danger).setDisabled(!v.registered||e.status==='paused')));
  else box.addTextDisplayComponents(text(`Rodada ${v.round}/${Math.max(v.totalRounds,1)} · ${v.seconds}s na atualização${v.roundClosed?' · aguardando próxima rodada':''}\nSeu clã: ${v.ownScore==null?'não inscrito':v.ownScore+' no jogo'}${v.complete?' · concluído':''}`));
  if(v.prompt)box.addTextDisplayComponents(text(`${short(v.prompt,400)}${v.scrambled?'\n**Anagrama: '+short(v.scrambled,40)+'**':''}${v.hints?.length?'\nPistas: '+v.hints.map(h=>short(h,300)).join('\n'):''}${m.game.kind==='treasure'?'\nEtapa '+((v.stage||0)+1)+'/'+v.totalRounds:''}\nTentativas nesta questão: ${v.attempts}/${choiceGame(v.kind)?1:v.settings.attemptLimit}`));
  const playable=e.status==='running'&&!e.emergency?.active&&m.status==='open'&&v.eligible&&!v.roundClosed&&!v.complete&&!(v.kind==='memory'&&v.moves>=v.settings.attemptLimit)&&!(textGame(v.kind)&&v.attempts>=v.settings.attemptLimit);
  if(v.options?.length)box.addActionRowComponents(row(...v.options.map((opt,n)=>button(s,'choice',short(opt,70),ButtonStyle.Primary,`${m.id},${m.game.roundIndex},${n}`).setDisabled(!playable||!!v.attempts))));
  else if(textGame(v.kind)&&v.prompt)box.addActionRowComponents(row(button(s,'answer','Responder em privado',ButtonStyle.Primary,m.id).setDisabled(!playable)));
  if(v.memory){for(let n=0;n<4;n++)box.addActionRowComponents(row(...v.memory.slice(n*4,n*4+4).map((symbol,j)=>button(s,'memory',`Carta ${n*4+j+1}`,ButtonStyle.Secondary,`${m.id},${n*4+j}`).setEmoji(emojis[memoryEmoji[symbol]||'duvida']).setDisabled(!playable||v.found.includes(n*4+j)))));box.addTextDisplayComponents(text(`Pares ${v.found.length/2}/8 · jogadas ${v.moves}/${v.settings.attemptLimit}. Duas cartas diferentes revelam um par; após erro, a próxima jogada fecha as duas.`));}
  if(v.kind==='bingo'){box.addTextDisplayComponents(text(`Compromisso do sorteio: ${v.drawCommitment||'a definir na abertura'}\nNúmeros chamados (${v.draws.length}/75): ${v.draws.join(', ')||'nenhum'}${v.card?'\n**Sua cartela**\n'+Array.from({length:5},(_,r)=>v.card.slice(r*5,r*5+5).map(n=>n===0?'★':String(n).padStart(2,'0')+(v.draws.includes(n)?'✓':'')).join(' · ')).join('\n'):''}`));if(v.card)box.addActionRowComponents(row(button(s,'claim','Conferir meu bingo',ButtonStyle.Secondary,m.id).setDisabled(!playable||v.claimed||v.claimAttempts>=v.settings.attemptLimit)));if(v.drawOrder)box.addTextDisplayComponents(text(`Auditoria final (ordem comprometida): ${v.drawOrder.join(', ')}`));}
  if(v.candidates?.length)box.addActionRowComponents(select(s,'vote',v.voted?'Voto já registrado':'Escolher clã para votar',v.candidates.map(tid=>({label:`#${e.teams.find(t=>t.id===tid)?.number} ${e.teams.find(t=>t.id===tid)?.name}`.slice(0,100),value:tid})),m.id,!playable||v.voted));
  if(v.result){const result=paginate(v.result,s.detailPage,10);s.detailPage=result.page;box.addTextDisplayComponents(text(`**Resultado confirmado**\n${result.items.map(r=>`${r.place}º · clã #${e.teams.find(t=>t.id===r.teamId)?.number||'?'} · ${r.score} no jogo · +${r.points} bônus`).join('\n')}`));box.addActionRowComponents(row(button(s,'detailsPrev','Anterior').setDisabled(!result.page),button(s,'detailsNext','Próxima').setDisabled(result.page===result.pages-1)));}
  if(s.admin)box.addActionRowComponents(row(button(s,'staff','Gerenciar jogo'),button(s,'new','Criar outro jogo')));
 }
 return finish(box,s);
}
const formActions=['newKind','settings','policy','question','answer','settle','correct','publicimage'];
function form(s,kind,fields,m){s.form={kind,token:randomUUID().slice(0,12),expires:Math.min(s.expires,Date.now()+600000),missionId:s.missionId,gameKind:s.newKind,roundIndex:m?.game.roundIndex,stage:m?.game.teams[eventFor(s)?.teams.find(t=>t.members.includes(s.ownerId))?.id]?.stage,expected:fingerprint(m),awardId:s.awardId};const modal=new ModalBuilder().setCustomId(`mj1:${s.id}:input:${s.form.token}`).setTitle(kind==='answer'?'Resposta privada':'Configuração do minijogo');for(const [id,label,max,value,required=true]of fields){const input=new TextInputBuilder().setCustomId(id).setStyle(max>100?TextInputStyle.Paragraph:TextInputStyle.Short).setMaxLength(max).setRequired(required);if(value!==undefined&&value!==null&&value!=='')input.setValue(String(value));modal.addLabelComponents(new LabelBuilder().setLabel(label).setTextInputComponent(input));}return modal;}
async function access(i,s,admin=false){const member=await i.guild.members.fetch({user:i.user.id,force:true});if(!member||member.user.bot||member.pending)throw userError('Membro humano atual e elegível necessário.');const a=await requireAccess(i.guild,i.user.id,i.channel,admin);s.admin=a.admin;if(getEvent(i.guildId)?.id!==s.eventId)throw userError('Edição corrente mudou; reabra o painel.');return {actorId:i.user.id,admin:a.admin,operationId:`int:${i.id}`,receiptId:i.id};}
async function humans(i,e,ids){for(const id of ids){const m=await i.guild.members.fetch({user:id,force:true});if(m.user.bot||m.pending||!e.teams.some(t=>t.members.includes(id)))throw userError('Representantes devem ser humanos elegíveis de clãs atuais.');}}
export async function handleGameInteraction(i){
 if((!i.isMessageComponent?.()&&!i.isModalSubmit?.())||!i.customId?.startsWith('mj1:'))return false;let s,locked=false;const received=Date.now();
 try{
  s=getSession(i,'mj1');const [, ,a,target]=i.customId.split(':'),memberActions=['open','refresh','mission','prev','next','detailsPrev','detailsNext','play','join','leave','choice','memory','vote','claim','answer','arena','cancel','notifications'];
  if(a==='open'||a==='arena'||a==='notifications')await i.deferReply({flags:MessageFlags.Ephemeral});else if(!formActions.includes(a))await i.deferUpdate();
  const formIsAnswer=a==='input'&&s.form?.kind==='answer';const memberConfirm=a==='confirm'&&['join','leave','vote','claim'].includes(s.pending?.kind);let ctx=await access(i,s,!memberActions.includes(a)&&!formIsAnswer&&!memberConfirm);
  if(formIsAnswer||memberConfirm||['join','leave','vote','claim','choice','memory','answer'].includes(a)){const tid=eventFor(s).teams.find(t=>t.members.includes(i.user.id))?.id||null;if(tid!==s.actorTeamId)throw userError('Seu clã mudou; reabra o painel antes de jogar.');}
  if(a==='notifications'){await openNotificationPreferences(i,{eventId:s.eventId});return true;}
  if(a==='open'){await openPrivateGames(i,{intent:s.intent,kindFilter:s.kindFilter,missionId:s.missionId,page:s.page});return true;}if(a==='arena'){await openPrivateLive(i,{type:'arena'});return true;}
  if(!s.private)throw userError('Abra seu painel privado.');if(s.busy)throw userError('Aguarde a operação anterior.');s.busy=true;locked=true;
  const e=eventFor(s),m=e.missions.find(m=>m.id===s.missionId);if(m&&s.kindFilter&&m.game?.kind!==s.kindFilter)throw userError('Este jogo não pertence ao dia escolhido.');
  if(a==='repairroom'){await repairGameRoom(i.guild,s.eventId,m.id,ctx);s.notice='Sala de respostas conferida e sincronizada.';await i.editReply(buildGamePanel(s));return true;}
  if(a==='publicimage'){if(!m)throw userError('Escolha um mini-jogo.');await collectPublicationMedia(i,s,{authorize:()=>access(i,s,true),apply:(ref,ctx)=>{setMissionMedia(i.guildId,s.eventId,m.id,ref,ctx);s.page='staff';},render:()=>buildGamePanel(s)});return true;}
  if(a==='removepublicimage'){setMissionMedia(i.guildId,s.eventId,m.id,null,ctx);s.page='staff';await i.editReply(buildGamePanel(s));return true;}
  if(formActions.includes(a)){
   let fields,kind=a;
   if(a==='newKind'){kind='create';s.newKind=i.values[0];if((e.gincanaFlowVersion===1&&!['quiz','treasure','anagram','memory','bingo'].includes(s.newKind))||(s.kindFilter&&s.kindFilter!==s.newKind)||!Object.hasOwn(GAME_TYPES,s.newKind))throw userError('Tipo de jogo inválido.');fields=[['title','Título',80,GAME_TYPES[s.newKind]]];}
   else{if(!isGame(m))throw userError('Escolha um minijogo.');const g=m.game;
    if(a==='answer'){if(target!==m.id)throw userError('Questão de outro jogo; atualize o painel.');fields=[['answer','Sua resposta (não envie no chat)',200,'']];}
    else if(a==='settings')fields=[['seconds','Segundos por rodada/jogo (10–3600)',4,g.settings.seconds],['points','Score por acerto (1–1000)',4,g.settings.points],['penalty','Penalidade por erro (0–1000)',4,g.settings.penalty],['attempts','Tentativas / jogadas por clã (1–100)',3,g.settings.attemptLimit],['placements','Bônus por colocação, separado por espaço',200,g.settings.placements.join(' ')]];
    else if(a==='policy'&&e.gincanaFlowVersion===1&&!s.advanced){kind='guidedPolicy';fields=[['title','Título do desafio',80,m.title],['rules','Como participar e regras',400,m.rules]];}
    else if(a==='policy')fields=[['title','Título',80,m.title],['rules','Regras públicas',400,m.rules],['ids','IDs: vazio todos; +IDs para acrescentar',3400,g.settings.allowedUsers.join(' ').length<=3400?g.settings.allowedUsers.join(' '):'',false],['selfvote','Votação: proibir autoavaliação? sim/não',3,g.settings.noSelfVote?'sim':'não']];
    else if(a==='question'){
     if(e.gincanaFlowVersion===1){kind='guidedQuestion';fields=[['prompt',g.kind==='treasure'?'Texto da pista':'Pergunta ou instrução',400,''],...(g.kind==='quiz'?[['options','Alternativas: uma por linha (2 a 4)',405,'']]:[]),['answer',g.kind==='quiz'?'Número da alternativa correta (1 a 4)':'Resposta correta',200,'']];}
     else fields=[['prompt','Pergunta / pista / instrução',400,''],['options','Quiz: 2–4 alternativas, uma por linha',405,'',false],['answer','Gabarito (quiz: índice 0–3; V/F: 0/1)',200,''],['hints','Pistas progressivas, uma por linha',3100,'',false]];
    }
    else if(a==='correct'&&e.gincanaFlowVersion===1&&!s.advanced){if(!m.awards.some(a=>a.id===s.awardId))throw userError('Escolha o prêmio no menu antes de corrigir.');kind='guidedCorrection';fields=[['amount','Novo total de pontos do prêmio',13,'10'],['reason','Motivo da correção (privado)',400,'']];}
    else if(a==='correct')fields=[['award','ID do prêmio (Gerenciar jogo)',40,''],['amount','Bônus corrigido',13,'10'],['reason','Justificativa privada',400,'']];
    else fields=[['order','Ordem dos clãs no empate (ou nenhum)',300,'nenhum'],['reason','Justificativa privada (ou sem empate)',400,'Sem empate']];
   }await i.showModal(form(s,kind,fields,m));return true;
  }
  if(a==='input'){
   const f=s.form;if(!f||Date.now()>f.expires||f.token!==target||f.missionId!==s.missionId)throw userError('Formulário expirado/contexto alterado.');s.form=null;const v=k=>i.fields.getTextInputValue(k).trim();
   if(f.kind==='answer'){const own=e.teams.find(t=>t.members.includes(i.user.id));if(!isGame(m)||f.roundIndex!==m.game.roundIndex||f.stage!==m.game.teams[own?.id]?.stage)throw userError('Rodada, etapa ou clã mudou: reabra o formulário.');ctx=await access(i,s);const r=answerGame(i.guildId,s.eventId,m.id,v('answer'),{...ctx,now:Date.now()},{receivedAt:received,receiptId:i.id});s.notice=r.correct?'Resposta aceita e correta; score salvo.':'Resposta aceita; tente novamente se ainda houver tentativas e prazo.';}
   else{
    if(f.kind!=='create'&&f.expected!==fingerprint(m))throw userError('Jogo mudou; revise configuração/resultado.');const p={kind:f.kind,missionId:s.missionId,expected:f.expected};
    if(f.kind==='create'){p.gameKind=f.gameKind;p.title=v('title');}
    else if(f.kind==='settings')p.patch={seconds:Number(v('seconds')),points:Number(v('points')),penalty:Number(v('penalty')),attemptLimit:Number(v('attempts')),placements:v('placements').split(/[,\s]+/).map(Number)};
    else if(f.kind==='guidedPolicy'){p.kind='policy';p.patch={title:v('title'),rules:v('rules')};}
    else if(f.kind==='policy'){const self=v('selfvote').toLowerCase();if(!['sim','não','nao'].includes(self))throw userError('Autoavaliação: sim ou não.');p.patch={title:v('title'),rules:v('rules'),allowedUsers:v('ids').startsWith('+')?[...new Set([...m.game.settings.allowedUsers,...v('ids').slice(1).trim().split(/[,\s]+/)])]:v('ids')?v('ids').split(/[,\s]+/):[],noSelfVote:self==='sim'};await humans(i,e,p.patch.allowedUsers);}
    else if(f.kind==='guidedQuestion'){p.kind='question';const options=m.game.kind==='quiz'?v('options').split(/\r?\n/):[];let answer=v('answer');if(m.game.kind==='quiz'){const n=Number(answer);if(!Number.isInteger(n)||n<1||n>options.length)throw userError('Informe o número da alternativa correta, de 1 até '+options.length+'.');answer=String(n-1);}p.question={prompt:v('prompt'),options,answer,hints:[]};}
    else if(f.kind==='question')p.question={prompt:v('prompt'),options:v('options')?v('options').split(/\r?\n/):[],answer:v('answer'),hints:v('hints')?v('hints').split(/\r?\n/):[]};
    else if(f.kind==='guidedCorrection'){p.kind='correct';p.awardId=f.awardId;p.amount=Number(v('amount'));p.reason=v('reason');}
    else if(f.kind==='correct'){p.awardId=v('award');p.amount=Number(v('amount'));p.reason=v('reason');}
    else{p.tieOrder=v('order')==='nenhum'?[]:v('order').split(/[,\s]+/).map(ref=>findTeam(e,ref).id);p.reason=v('reason');}
    p.summary=`Salvar ${({create:'novo jogo',settings:'regras e pontos',policy:'participantes e título',question:'pergunta ou pista',correct:'correção',settle:'resultado'})[p.kind]||'alteração'}?\n${short(p.question?`Pergunta/pista: ${p.question.prompt}\nResposta: ${p.question.answer}\n${p.question.options.join('\n')}`:p.patch?Object.entries(p.patch).map(([k,v])=>`${({seconds:'Duração em segundos',points:'Pontos por acerto',penalty:'Penalidade',attemptLimit:'Tentativas',placements:'Bônus por colocação',title:'Título',rules:'Regras',allowedUsers:'Participantes',noSelfVote:'Impedir voto na própria equipe'})[k]||k}: ${Array.isArray(v)?v.join(', '):v}`).join('\n'):p.title||'Revise a ação antes de confirmar.',1250)}${p.reason?'\nMotivo privado: '+short(p.reason,400):''}\n${p.kind==='question'?'Gabarito será selado; esta revisão é privada da staff.':''}`;s.pending=p;
   }
  }else if(a==='confirm'){
   const p=s.pending;if(!p||p.missionId!==s.missionId)throw userError('Confirmação expirada.');const memberOperation=['join','leave','vote','claim'].includes(p.kind);ctx=await access(i,s,!memberOperation);
   if(!memberOperation&&p.kind!=='create'&&p.expected!==fingerprint(m))throw userError('Jogo mudou; revise a confirmação.');
   if(p.patch?.allowedUsers){await humans(i,eventFor(s),p.patch.allowedUsers);ctx=await access(i,s,true);if(p.expected!==fingerprint(eventFor(s).missions.find(v=>v.id===s.missionId)))throw userError('Estado mudou durante validação.');}
   if(p.kind==='create'){s.missionId=createGame(i.guildId,s.eventId,p.gameKind,p.title,ctx);s.page='staff';}
   else if(['settings','policy'].includes(p.kind))configureGame(i.guildId,s.eventId,m.id,p.patch,ctx);
   else if(p.kind==='question')addGameQuestion(i.guildId,s.eventId,m.id,p.question,ctx);
   else if(p.kind==='join')joinGame(i.guildId,s.eventId,m.id,ctx);
   else if(p.kind==='leave')leaveGame(i.guildId,s.eventId,m.id,ctx);
   else if(p.kind==='vote')voteGame(i.guildId,s.eventId,m.id,p.teamId,ctx);
   else if(p.kind==='claim'){const r=claimBingo(i.guildId,s.eventId,m.id,ctx);s.notice=r.valid?'Bingo validado; score registrado.':'Nenhuma linha completa. Conferência registrada: '+r.attempts+'/'+m.game.settings.attemptLimit;}
   else if(p.kind==='transition'){
    if(p.action==='abrir')for(const [uid,part]of Object.entries(m.game.participants))if(!part.withdrawnAt&&!part.revokedAt)await humans(i,eventFor(s),[uid]);ctx=await access(i,s,true);if(p.expected!==fingerprint(eventFor(s).missions.find(v=>v.id===s.missionId)))throw userError('Participantes/estado mudaram.');transitionGame(i.guildId,s.eventId,m.id,p.action,ctx);
   }else if(p.kind==='hint')revealGameHint(i.guildId,s.eventId,m.id,ctx);
   else if(p.kind==='nextround')nextGameRound(i.guildId,s.eventId,m.id,ctx);
   else if(p.kind==='draw')drawBingo(i.guildId,s.eventId,m.id,ctx);
   else if(p.kind==='clearquestions')clearGameQuestions(i.guildId,s.eventId,m.id,ctx);
   else if(p.kind==='settle')settleGame(i.guildId,s.eventId,m.id,ctx,{tieOrder:p.tieOrder,reason:p.reason});
   else if(p.kind==='correct')correctTypedAward(i.guildId,s.eventId,m.id,p.awardId,p.amount,p.reason,ctx);
   else if(p.kind==='publish'){if(e.emergency?.active)throw userError('Manutenção ativa.');requestMissionPublication(i.guildId,s.eventId,m.id,{automatic:true,renew:true,actorId:i.user.id,username:i.user.username});}
   else throw userError('Operação inválida.');s.pending=null;if(p.kind!=='claim')s.notice='✅ Alteração salva. Confira a situação no painel.';
  }else if(a==='cancel')s.pending=null;
  else if(a==='choice'){if(!isGame(m))throw userError('Escolha jogo.');const [mid,round,value]=target.split(',');if(mid!==m.id||Number(round)!==m.game.roundIndex)throw userError('Rodada/jogo mudou; atualize o painel.');const r=answerGame(i.guildId,s.eventId,m.id,value,{...ctx,now:Date.now()},{receivedAt:received,receiptId:i.id});s.notice=r.correct?'Alternativa correta. Score salvo.':'Alternativa registrada. Aguarde a próxima rodada.';}
  else if(a==='memory'){const [mid,pos]=target.split(',');if(mid!==m?.id)throw userError('Tabuleiro de outro jogo; atualize o painel.');pickMemory(i.guildId,s.eventId,m.id,Number(pos),{...ctx,now:Date.now()});}
  else if(['join','leave','vote','claim','start','pause','close','cancelgame','publish','clearquestions','hint','nextround','draw'].includes(a)){if(!isGame(m))throw userError('Escolha um jogo.');if(['vote','claim'].includes(a)&&target!==m.id)throw userError('Jogo mudou; atualize o painel.');const action={start:'abrir',pause:m.status==='paused'?'retomar':'pausar',close:'encerrar',cancelgame:'cancelar'}[a];s.pending={kind:action?'transition':a,action,missionId:s.missionId,expected:fingerprint(m),teamId:a==='vote'?i.values[0]:null,summary:`Confirmar ${action||({join:'inscrição',leave:'desistência',vote:'voto',claim:'conferência do bingo',publish:'publicação',clearquestions:'limpeza das questões',hint:'liberação de pista',nextround:'próxima rodada',draw:'sorteio do número'}[a]||'ação')} em #${m.number} ${short(m.title,80)}?\n${a==='leave'?'Sua inscrição será marcada como desistente.':a==='vote'?'Voto único e definitivo para o clã #'+e.teams.find(t=>t.id===i.values[0])?.number:a==='draw'?'Revelar o próximo número da ordem comprometida; não pode voltar ou sortear novamente.':a==='close'?'Encerrar não concede bônus sozinho.':a==='start'?'Inscrições e regras serão bloqueadas; confirme participantes elegíveis antes de iniciar.':''}`};}
  else if(a==='mission'){if(!e.missions.some(v=>v.id===i.values[0]&&isGame(v)&&(!s.kindFilter||v.game.kind===s.kindFilter)))throw userError('Escolha um jogo deste dia.');s.missionId=i.values[0];s.pending=null;s.form=null;s.detailPage=0;s.page=e.gincanaFlowVersion===1&&s.admin?'staff':'play';}
  else if(a==='new'){s.page='catalog';}
  else if(a==='awardselect'){if(!m?.awards.some(a=>a.id===i.values?.[0]))throw userError('Prêmio indisponível.');s.awardId=i.values[0];}
  else if(a==='staffsection'){s.advanced=i.values?.[0]==='advanced';if(!['staff','rounds','game-results','advanced'].includes(i.values?.[0]))throw userError('Área inválida.');s.page=s.advanced?'staff':i.values[0];s.detailPage=0;}else if(a==='staff'){s.page='staff';s.detailPage=0;}
  else if(a==='play'){s.page='play';s.detailPage=0;}
  else if(a==='prev'||a==='next')s.offset=Math.max(0,s.offset+(a==='next'?1:-1));
  else if(a==='detailsPrev'||a==='detailsNext')s.detailPage=Math.max(0,s.detailPage+(a==='detailsNext'?1:-1));
  else if(a!=='refresh')throw userError('Ação inválida.');await i.editReply(buildGamePanel(s));
 }catch(error){await privateError(i,error);}finally{if(locked)s.busy=false;}return true;
}
