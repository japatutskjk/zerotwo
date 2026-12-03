import {topPortraits} from './cardPortraits.js';
import {addCard} from './imageCard.js';
import {discordTime} from './discordTime.js';
import {randomUUID,createHash} from 'node:crypto';
import {ContainerBuilder,TextDisplayBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,MessageFlags,escapeMarkdown,EmbedBuilder,ChannelType} from 'discord.js';
import {readEvents,changeEvents,selectEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {repositoryEvents} from '../../services/jsonStore.js';
import {operation} from './operationContext.js';
import {ranking,isRankingFrozen} from './rankingService.js';
import {boardTask,enqueueScoreboard} from './scoreboardState.js';
import {userError} from '../../services/chatPrompt.js';
import {decoratedContainer,text,row} from '../../services/panels.js';

const inFlight=new Set();
const cardRevision=5;
const eventFor=(guildId,eventId)=>readEvents(guildId).find(e=>e.id===eventId);
export function changeBoard(guildId,eventId,fn){return operation({},()=>changeEvents(guildId,events=>{const event=events.find(e=>e.id===eventId);if(!event)throw userError('Evento não encontrado.');return fn(event);}));}
const safe=value=>escapeMarkdown(String(value)).slice(0,90);
const digest=value=>createHash('sha256').update(value).digest('hex').slice(0,24);
const reference=(guildId,eventId,generation)=>`Zero Two • placar ${digest(guildId+':'+eventId+':'+generation)}`;
export function scoreboardPayload(event,{snapshot=event,now=Date.now(),previous=[],frozen=false,generation=0,guildId='',guild,guildIcon}={}){
 const list=ranking(snapshot),positions=new Map(previous.map((t,i)=>[t.id,i])),leader=list[0]?.points||0;
 const rows=list.slice(0,10).map((t,i)=>{const prior=positions.get(t.id),move=prior===undefined?'':prior>i?` ↑${prior-i}`:prior<i?` ↓${i-prior}`:'';return `${['🥇','🥈','🥉'][i]||`${i+1}º`} **UID - ${t.number} ${safe(t.name.charAt(0).toLocaleUpperCase('pt-BR')+t.name.slice(1))}** — **${t.points} pts**${move}${i?` · ${leader-t.points} ${leader-t.points===1?'ponto':'pontos'} de diferença da equipe líder`:''}`;});
 const box=decoratedContainer({guildIcon},'## 🏆 ZERO TWO • RANKING').addTextDisplayComponents(text(`**${safe(event.name)}** · ${frozen?'🔒 Placar congelado':({preparation:'Preparação',running:'Em andamento',paused:'Pausado',finished:'Finalizado',archived:'Arquivado'})[event.status]||event.status}\n${snapshot.teams.length} equipes · ${snapshot.teams.reduce((n,t)=>n+t.members.length,0)} participantes\n${rows.join('\n')||(frozen?'Nenhuma classificação publicada antes do congelamento.':'Nenhuma equipe criada.')}\n-# ${frozen?'Valores da última publicação confirmada.\n-# ':''}Atualizado em ${discordTime(now)}`));
 const file=addCard(box,{guild:guild,kind:'Ranking',title:event.name,subtitle:frozen?'CLASSIFICAÇÃO CONGELADA':'CLASSIFICAÇÃO GERAL',stats:[['Equipes',list.length],['Participantes',snapshot.teams.reduce((n,t)=>n+t.members.length,0)]],rows:list.slice(0,10).map((t,i)=>[(i+1)+'º   '+t.name,t.points+' pts',topPortraits(event,t.id,{snapshot})])});
 box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`sb1:${event.id}:open`).setLabel('🏆 Ranking completo').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId(reference(guildId,event.id,generation)).setLabel('Placar ao vivo').setStyle(ButtonStyle.Secondary).setDisabled(true)));
 box.addTextDisplayComponents(text(`-# Comando executado por: Zero Two • atualização automática`));
 return{components:[box],files:[file],attachments:[],flags:MessageFlags.IsComponentsV2,allowedMentions:{parse:[]}};
}
function textOf(message){const collect=c=>{const raw=c?.toJSON?.()||c;return [raw?.content||'',...(raw?.components||[]).map(collect)].join('\n');};return(message.components||[]).map(collect).join('\n');}
async function fetchChannel(guild,id){try{return await guild.channels.fetch(id);}catch(e){if(Number(e.code)===10003)return null;throw e;}}
async function fetchMessage(channel,id){if(!id)return null;try{return await channel.messages.fetch(id);}catch(e){if(Number(e.code)===10008)return null;throw e;}}
function ownMessage(guild,message,marker){return message?.author?.id===guild.client.user.id&&[marker,marker.replace('Zero Two •','Kyota •')].some(value=>textOf(message).includes(value)||JSON.stringify(message.components||[]).includes(value));}
export function requestScoreboard(guildId,eventId,{repair=false,renew=false,adoptMessageId}={}){
 const config=readGincanaConfig(guildId);
 if(!config.rankingChannelId)throw userError('O dono precisa escolher o canal do ranking em zero.config gincana e salvar.');
 return changeBoard(guildId,eventId,event=>{
  const b=event.scoreboard??={enabled:true,renderedVersion:-1,generation:0,suppressThroughVersion:event.version||0};
  if(renew){
   if(inFlight.has(guildId+':'+eventId)||b.creation&&!b.messageId)throw userError('O envio anterior do ranking ainda precisa ser confirmado. Aguarde antes de publicar novamente.');
   b.previousLocation={channelId:b.channelId,messageId:b.messageId};b.channelId=config.rankingChannelId;b.messageId=null;b.creation=null;b.generation=(b.generation||0)+1;b.repairRequested=false;b.adoptMessageId=null;
  }
  b.enabled=true;b.channelId??=config.rankingChannelId;
  if(b.channelId!==config.rankingChannelId&&!repair)throw userError('O canal configurado mudou. Use ranking reparar com confirmação.');
  if(repair)b.repairRequested=true;if(adoptMessageId)b.adoptMessageId=adoptMessageId;
  enqueueScoreboard(event,guildId,{immediate:true,reset:true});return b.channelId;
 });
}
export function freezeRanking(guildId,eventId,frozen,context){
 return operation(context,()=>changeEvents(guildId,events=>{const event=events.find(e=>e.id===eventId);if(!event)throw userError('Evento não encontrado.');event.rankingFrozen=frozen;}));
}
function snapshot(event){return{id:event.id,name:event.name,status:event.status,teams:event.teams.map(t=>({id:t.id,number:t.number,name:t.name,members:[...t.members],bonus:t.bonus||0})),scores:structuredClone(event.scores)};}
function queueNotice(event,guildId,{kind,channelId,body,leaderId,now}){
 if(!channelId)return;
 const key=`scoreboard-notice:${kind}:${guildId}:${event.id}:${event.scoreboard.desiredVersion}`;
 if(event.outbox.some(e=>e.key===key))return;
 event.outbox.push({id:randomUUID(),key,type:'scoreboard_notice',guildId,eventId:event.id,channelId,body,leaderId,kind,status:'pending',attempts:0,nextAttemptAt:0,nonce:digest(key)});
}
export async function processScoreboard(guild,eventId,{now=Date.now()}={}){
 const key=guild.id+':'+eventId;if(inFlight.has(key))return{busy:true};
 let event=eventFor(guild.id,eventId),board=event?.scoreboard,task=event&&boardTask(event),config=readGincanaConfig(guild.id);
 if(!board?.enabled||!config.enabled||!task||!['pending','error','processing'].includes(task.status)||task.nextAttemptAt>now)return{idle:true};
 inFlight.add(key);
 let creationAttempt=false;
 try{
  changeBoard(guild.id,eventId,e=>{const t=boardTask(e);t.status='processing';t.attempts++;e.scoreboard.pendingError=null;});
  event=eventFor(guild.id,eventId);board=event.scoreboard;task=boardTask(event);
  if(config.rankingChannelId!==board.channelId){
   if(!board.repairRequested)throw Object.assign(Error('Canal configurado mudou; confirme reparação.'),{repair:true});
   const old=await fetchChannel(guild,board.channelId),oldMessage=old&&await fetchMessage(old,board.messageId);
   if(oldMessage)throw Object.assign(Error('A mensagem anterior ainda existe. Preserve o canal original ou remova a mensagem antiga conscientemente antes de mover.'),{repair:true});
   changeBoard(guild.id,eventId,e=>{const b=e.scoreboard;b.previousLocation={channelId:b.channelId,messageId:b.messageId};b.channelId=config.rankingChannelId;b.messageId=null;b.creation=null;b.generation=(b.generation||0)+1;});
   board=eventFor(guild.id,eventId).scoreboard;
  }
  const channel=await fetchChannel(guild,board.channelId);
  if(!channel||channel.guildId!==guild.id||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(channel.type)||!channel.messages||typeof channel.send!=='function')throw Object.assign(Error('Canal do ranking indisponível. Configure e repare.'),{repair:!channel});
  let message=await fetchMessage(channel,board.messageId);
  let marker=reference(guild.id,event.id,board.generation||0);
  if(message&&!ownMessage(guild,message,marker))throw Object.assign(Error('Mensagem vinculada não pertence a este placar.'),{repair:true});
  if(board.adoptMessageId){
   const candidate=await fetchMessage(channel,board.adoptMessageId);if(!ownMessage(guild,candidate,marker))throw Object.assign(Error('ID informado não comprova mensagem do placar.'),{repair:true});
   message=candidate;changeBoard(guild.id,eventId,e=>{e.scoreboard.messageId=candidate.id;e.scoreboard.adoptMessageId=null;});
  }
  if(!message&&board.messageId&&!board.repairRequested)throw Object.assign(Error('Mensagem apagada. Use ranking reparar.'),{repair:true});
  if(!message&&board.messageId&&board.repairRequested&&!board.creation){changeBoard(guild.id,eventId,e=>{e.scoreboard.messageId=null;e.scoreboard.generation=(e.scoreboard.generation||0)+1;});board=eventFor(guild.id,eventId).scoreboard;marker=reference(guild.id,event.id,board.generation);}
  if(!message&&board.creation){
   const recent=await channel.messages.fetch({limit:100}),found=recent.find(m=>ownMessage(guild,m,marker));
   if(found){message=found;changeBoard(guild.id,eventId,e=>{e.scoreboard.messageId=found.id;e.scoreboard.creation=null;});}
   else if(now-Date.parse(board.creation.startedAt)>240000)throw Object.assign(Error('Criação incerta fora da janela de nonce; revisão necessária. Informe o ID da mensagem existente para vincular.'),{repair:true});
  }
  event=eventFor(guild.id,eventId);board=event.scoreboard;
  const frozen=isRankingFrozen({...event,scoreboard:{...board,freezeOnPause:config.rankingFreezeOnPause!==false}});
  if(frozen&&board.frozenRendered&&message){changeBoard(guild.id,eventId,e=>{boardTask(e).status='waiting_freeze';});return{frozen:true};}
  const capture=snapshot(event),version=event.version||0,visible=frozen?board.snapshot||{...capture,teams:[],scores:{}}:capture;
  const payload=scoreboardPayload(event,{snapshot:visible,now,previous:board.positions||[],frozen,generation:board.generation||0,guildId:guild.id,guild,guildIcon:guild.iconURL?.({extension:'png',size:128})});
  if(message){await message.edit({...payload,content:null,embeds:[]});}
  else{
   if(!board.creation)changeBoard(guild.id,eventId,e=>{e.scoreboard.creation={startedAt:new Date(now).toISOString(),nonce:digest(guild.id+':'+event.id+':'+(board.generation||0))};});
   const claim=eventFor(guild.id,eventId).scoreboard.creation;
   creationAttempt=true;
   message=await channel.send({...payload,nonce:claim.nonce,enforceNonce:true});
   if(!message?.id)throw Error('Discord não retornou ID da mensagem.');
  }
  changeBoard(guild.id,eventId,e=>{
   const b=e.scoreboard,t=boardTask(e),wasFrozen=b.frozenRendered;b.cardRevision=cardRevision;b.messageId=message.id;b.creation=null;b.pendingError=null;t.lastError=null;b.lastSuccessAt=new Date(now).toISOString();b.repairRequested=false;b.freezeOnPause=config.rankingFreezeOnPause!==false;b.frozenRendered=frozen;
   if(frozen){t.status='waiting_freeze';return;}
   if(version<(b.renderedVersion??-1))throw Error('Renderização regressiva recusada.');
   const list=ranking(capture),leader=list[0]?.id||null,old=b.lastLeaderId;
   if(!wasFrozen&&config.rankingAnnouncements!==false&&e.status==='running'&&old&&leader&&leader!==old&&version>(b.suppressThroughVersion??-1)&&(!b.lastLeadAnnouncementAt||now-Date.parse(b.lastLeadAnnouncementAt)>=600000)){
    queueNotice(e,guild.id,{kind:'lead',channelId:config.publicationChannelId,body:`🏆 Virada no ranking de ${safe(e.name)}: #${list[0].number} ${safe(list[0].name)} assumiu a liderança.`,leaderId:leader,now});if(config.publicationChannelId)b.lastLeadAnnouncementAt=new Date(now).toISOString();
   }
   b.renderedVersion=version;b.snapshot=capture;b.previousPositions=b.positions||[];b.positions=list.map(({id,points})=>({id,points}));b.lastLeaderId=leader;
   if((b.desiredVersion||0)>version){t.status='pending';t.nextAttemptAt=now+Math.min(3000,Math.max(1000,config.rankingDebounceMs||2000));}else{t.status='done';t.attempts=0;}
  });
  return{messageId:message.id,version,frozen};
 }catch(error){
  changeBoard(guild.id,eventId,e=>{
   const t=boardTask(e),b=e.scoreboard;b.pendingError=error.repair?error.message:'Falha no placar: confira canal, permissões e disponibilidade.';
   if(creationAttempt&&[400,403,404,429].includes(error.status))b.creation=null;
   t.status=error.repair||t.attempts>=5?'repair_required':'error';t.lastError=b.pendingError;
   const retry=Math.max(1000,Number(error.retry_after||error.retryAfter||0)*1000);t.nextAttemptAt=now+Math.max(retry,Math.min(300000,1000*2**Math.min(t.attempts,8)));
   if(t.status==='repair_required')queueNotice(e,guild.id,{kind:'warning',channelId:config.auditChannelId,body:`Placar de ${safe(e.name)} requer revisão. A pontuação continua salva. Use zero.gincana ranking reparar.`,now});
  });return{error:true};
 }finally{inFlight.delete(key);}
}
export function recoverScoreboards(guildId,{now=Date.now()}={}){
 for(const event of readEvents(guildId))if(event.scoreboard?.enabled)changeBoard(guildId,event.id,e=>{
  const b=e.scoreboard,t=boardTask(e);b.suppressThroughVersion=e.version||0;b.frozenRendered=false;
  // A restored JSON may be older than the message still hosted by Discord.
  // Reconcile healthy boards once on boot; uncertain/failed boards retain their retry budget.
  const refreshCard=b.messageId && b.cardRevision!==cardRevision && b.attemptedCardRevision!==cardRevision;
  if(refreshCard)b.attemptedCardRevision=cardRevision;
  if(refreshCard||t?.status!=='repair_required')enqueueScoreboard(e,guildId,{now,immediate:true,reset:!!refreshCard});
 });
}
export function startScoreboards(client,{clock=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let stopped=false,timer,wakeAt=Infinity,busy=false,dirty=false;
 const pending=()=>[...client.guilds.cache.values()].flatMap(g=>readGincanaConfig(g.id).enabled?selectEvents(g.id,events=>events.filter(e=>e.scoreboard?.enabled&&['pending','error','processing'].includes(boardTask(e)?.status)).map(e=>({nextAttemptAt:boardTask(e).nextAttemptAt}))):[]);
 const schedule=(delay=250)=>{if(stopped)return;const when=clock()+Math.max(0,delay);if(timer&&wakeAt<=when)return;if(timer)clearTimer(timer);wakeAt=when;timer=setTimer(tick,Math.max(0,delay));timer?.unref?.();};
 const tick=async()=>{timer=null;wakeAt=Infinity;if(busy||stopped)return;busy=true;dirty=false;try{const jobs=[];for(const guild of client.guilds.cache.values())for(const event of selectEvents(guild.id,events=>events.map(e=>({id:e.id,status:e.status,gincanaFlowVersion:e.gincanaFlowVersion,scoreboard:{enabled:e.scoreboard?.enabled,configFingerprint:e.scoreboard?.configFingerprint},task:boardTask(e)?.status,due:boardTask(e)?.nextAttemptAt})))){
  if(!event.scoreboard?.enabled){
    const config=readGincanaConfig(guild.id);
    if(event.gincanaFlowVersion===1 && config.enabled && config.activeEventId===event.id && config.rankingChannelId && ['preparation','running'].includes(event.status)) requestScoreboard(guild.id,event.id);
    continue;
  }
  const cfg=readGincanaConfig(guild.id),fingerprint=JSON.stringify([cfg.rankingChannelId,cfg.rankingFreezeOnPause,cfg.enabled,'uid-v1']);
  if(event.scoreboard.configFingerprint!==fingerprint)changeBoard(guild.id,event.id,e=>{e.scoreboard.configFingerprint=fingerprint;enqueueScoreboard(e,guild.id,{now:clock(),immediate:true});});
  if(event.scoreboard.configFingerprint===fingerprint&&(!['pending','error','processing'].includes(event.task)||event.due>clock()))continue;
  jobs.push(()=>processScoreboard(guild,event.id,{now:clock()}));
 }await Promise.all(Array.from({length:Math.min(4,jobs.length)},async()=>{while(jobs.length)await jobs.shift()();}));}catch{console.error('Placar pendente: consulte diagnóstico e ranking reparar.');}finally{busy=false;const tasks=pending();if(dirty)schedule();else if(tasks.length)schedule(Math.max(10,Math.min(...tasks.map(t=>t.nextAttemptAt||clock()))-clock()));}};
 for(const guild of client.guilds.cache.values())recoverScoreboards(guild.id,{now:clock()});
 const listener=event=>{if(['gincanas.json','config.json'].includes(event.file)){dirty=true;schedule();}};repositoryEvents.on('commit',listener);schedule();
 return()=>{stopped=true;if(timer)clearTimer(timer);repositoryEvents.off('commit',listener);};
}
export async function pinScoreboard(guild,eventId){
 const b=eventFor(guild.id,eventId)?.scoreboard;if(!b?.messageId)throw userError('Publique o placar antes de fixar.');
 const channel=await fetchChannel(guild,b.channelId),message=channel&&await fetchMessage(channel,b.messageId);if(!ownMessage(guild,message,reference(guild.id,eventId,b.generation||0)))throw userError('Placar indisponível para fixar.');
 await message.pin('Zero Two: placar permanente da gincana');return b.messageId;
}
export async function deliverScoreboardNotice(guild,item){
 const event=eventFor(guild.id,item.eventId);if(!event||!readGincanaConfig(guild.id).enabled)return{repair:true};
 const config=readGincanaConfig(guild.id);
 if(item.kind==='lead'&&(config.rankingAnnouncements===false||isRankingFrozen(event)||event.status!=='running'||event.scoreboard?.lastLeaderId!==item.leaderId))return{superseded:true};
 if(item.channelId!==(item.kind==='lead'?config.publicationChannelId:config.auditChannelId))return{repair:true};
 const channel=await fetchChannel(guild,item.channelId);if(!channel?.send)return{repair:true};
 const marker='Zero Two • aviso '+item.nonce;
 if(item.deliveryStartedAt){const recent=await channel.messages.fetch({limit:100}),found=recent.find(m=>m.author?.id===guild.client.user.id&&m.embeds?.some(e=>[marker,marker.replace('Zero Two •','Kyota •')].includes(e.footer?.text)));if(found)return{messageId:found.id};if(Date.now()-Date.parse(item.deliveryStartedAt)>240000)return{repair:true};}
 changeBoard(guild.id,item.eventId,e=>{e.outbox.find(o=>o.key===item.key).deliveryStartedAt=new Date().toISOString();});
 const sent=await channel.send({embeds:[new EmbedBuilder().setColor(0xe85d98).setDescription(item.body.slice(0,1500)).setFooter({text:marker})],nonce:item.nonce,enforceNonce:true,allowedMentions:{parse:[]}});return{messageId:sent.id};
}
