import {sendPanelView} from '../../services/cloud/runtime.js';
import {teamListEmbeds} from './teamList.js';
import {addByRole,joinWithRole,leaveWithRole} from './roster.js';
import {teamPrompt,statusText,stageControls,stageInteraction} from './stages.js';
import {noticeText} from './noticeText.js';
import {withPublicationMedia} from './publicationMedia.js';
import {emoji} from '../../services/emojis.js';
import {handleCapacitySelect} from './capacityMigration.js';
import {openNotificationPreferences,requireNotificationConsent} from './notificationPanels.js';
import {notificationStats} from './notificationService.js';
import {randomUUID} from 'node:crypto';
import {ModalBuilder,LabelBuilder,TextInputBuilder,TextInputStyle,MessageFlags,ChannelType,PermissionFlagsBits as P} from 'discord.js';
import {newSession,getSession,privateError} from '../../services/panels.js';
import {getEvent,ownTeam,validateMember} from '../../services/gincanaService.js';
import {readGincanaConfig,setGincanaConfig,resetGincanaConfig,isOwner} from '../../services/guildConfig.js';
import {readEvents,changeEvents} from '../../services/gincanaStore.js';
import {userError,askInChat} from '../../services/chatPrompt.js';
import {requireAccess} from './access.js';
import {operation} from './operationContext.js';
import {openFiveGincana,createFiveTeams,publishFiveSignup,setFiveEnrollment,requestFiveTeam,decideFiveRequest,cancelFiveRequest,prepareFiveGame,fiveMode,FIVE_GAMES,enqueueReviewSync} from './gincanaFiveService.js';
import {flushFive,validateFivePublicChannel,repairFiveResources,validateFiveResources} from './gincanaFiveDelivery.js';
import {buildFivePanel} from './gincanaFiveView.js';
import {assignLeadership,leadershipFingerprint} from './leadershipService.js';
import {transitionEvent} from './eventService.js';
import {updateMember} from './teamService.js';
import {openPrivateGames,openGameEntry} from './gamePanels.js';
import {openPrivateMission} from './missionPanels.js';
import {publishAnnouncement} from './schedulerService.js';
import {deliverAnnouncement} from './announcementsService.js';
import {processOutbox} from './outboxService.js';
import {createSetupInfrastructure,setupSignature,planPrivateReplacements} from './setupInfrastructure.js';
import {gincanaProfile} from './profile.js';
import {openPreviewEntry} from './previewPanels.js';
import {collectPublicationMedia} from './publicationMediaPrompt.js';

export const usesFiveFlow=gid=>fiveMode(getEvent(gid))||readGincanaConfig(gid).gincanaFlowVersion===1||(!getEvent(gid)&&readGincanaConfig(gid).gincanaFlowVersion!==0);
const source=i=>({guild:i.guild,guildId:i.guildId,channel:i.channel,channelId:i.channelId,author:i.user||i.author});
const actor=s=>s.user?.id||s.author.id;
const context=(i,a)=>({actorId:actor(i),admin:a.admin,owner:isOwner(i.guild,actor(i)),operationId:`${i.user?'int':'msg'}:${i.id||randomUUID()}`});
const event=s=>getEvent(s.guildId);
const remember=(s,request)=>{s.pending={...request,previous:s.fivePage};s.fivePage='confirm';};
const ownerOnly=i=>{if(!isOwner(i.guild,actor(i)))throw userError('Somente donos e administradores configurados podem salvar configurações. Use `zero.gincana canais` ou `zero.gincana apresentadores`.');};
const staffOnly=a=>{if(!a.admin)throw userError('Somente administradores configurados podem preparar a gincana. Membros podem usar `zero.gincana` para participar.');};
const ownerPages=new Set(['channels','presenters','savechannels','savepresenters','channel','presenter','enable','automaticchannels','settingsmore']);
const staffActions=new Set(['new','createteams','publish','togglesignup','settings','signup','publications','writenotice','sendnotice','missions','lifecycle','finish','leadership','leaderselect','repairresources']);

async function access(i,s,useMessageMember=false){
 const uid=actor(i),member=useMessageMember&&i.member?.user?.id===uid?i.member:await i.guild.members.fetch({user:uid,force:true});
 if(!member||member.user.bot)throw userError('Somente membros humanos deste servidor podem usar a gincana.');
 const c=readGincanaConfig(i.guildId),authorized=c.enabled?await requireAccess(i.guild,uid,i.channel,false,member):{admin:isOwner(i.guild,uid)},admin=authorized.admin;
 if(!c.enabled&&!isOwner(i.guild,uid))throw userError('A gincana está desativada. O dono pode ativá-la em `zero.config gincana`.');
 const activeEvent=event(i);
 if(activeEvent?.emergency?.active&&!admin)throw userError('A gincana está em manutenção. Aguarde a administração.');
 if(s?.eventId&&activeEvent?.id!==s.eventId)throw userError('A gincana mudou. Abra seu painel novamente com `zero.gincana`.');
 const profile=gincanaProfile(i.guild,uid,activeEvent,{admin});if(s){s.admin=admin;s.discordAdmin=member.permissions?.has(P.Administrator);s.profile=profile;}return {admin,config:c,profile,discordAdmin:member.permissions?.has(P.Administrator)};
}
function session(i,extra={}){return newSession('f5',source(i),{guild:i.guild,eventId:event(i)?.id,admin:false,private:false,fivePage:'home',...extra});}
export async function openFiveEntry(message,extra={},checkedAccess){
 const a=checkedAccess??await access(message);if(['channels','presenters','settings'].includes(extra.fivePage))ownerOnly(message);
 const s=session(message,{...extra,admin:a.admin,discordAdmin:a.discordAdmin,profile:a.profile});s.message=await message.channel.send({...buildFivePanel(s),flags:MessageFlags.IsComponentsV2});return s;
}
async function privatePanel(i,extra={},checkedAccess){const a=checkedAccess??await access(i),s=session(i,{...extra,admin:a.admin,discordAdmin:a.discordAdmin,profile:a.profile,private:true});s.render=body=>i.editReply(body);if(s.eventId&&await requireNotificationConsent(i,s.eventId,{fivePage:s.fivePage,teamId:s.teamId})){s.consentRequired=true;return s;}if(['channels','presenters'].includes(s.fivePage)){ownerOnly(i);s.configExpected=JSON.stringify(readGincanaConfig(i.guildId));}s.message=await i.editReply({...buildFivePanel(s),flags:MessageFlags.IsComponentsV2})??await i.fetchReply?.();return s;}
export const openPrivateFive=privatePanel;
export async function publishSignupNow(source){const a=await access(source);staffOnly(a);const e=event(source);if(!fiveMode(e))throw userError('Abra a gincana com `zero.gincana abrir <nome>` antes de publicar inscrições.');await flushFive(source.guild);const options=await publicationOptions(source,source),fresh=await access(source);staffOnly(fresh);publishFiveSignup(source.guildId,e.id,context(source,fresh),options);await flushFive(source.guild);return event(source).outbox.find(t=>t.type==='five_signup'&&t.generation===event(source).enrollment.generation);}
function form(s,kind,fields){
 s.form={kind,token:randomUUID().slice(0,12),expires:s.expires,...(kind==='createteams'?{teamIds:event(s).teams.map(t=>t.id),fieldCount:fields.length}:{})};
 const modal=new ModalBuilder().setCustomId(`f5:${s.id}:input:${s.form.token}`).setTitle({new:'Abrir gincana',createteams:'Criar equipes',writenotice:'Escrever aviso'}[kind]);
 for(const [id,label,max,value]of fields){const input=new TextInputBuilder().setCustomId(id).setStyle(max>100?TextInputStyle.Paragraph:TextInputStyle.Short).setMaxLength(max).setRequired(true);if(value)input.setValue(value);modal.addLabelComponents(new LabelBuilder().setLabel(label.slice(0,45)).setTextInputComponent(input));}return modal;
}
async function publish(i,s,ctx){
 staffOnly(ctx);const e=event(s);s.resume='publish';
 if(!fiveMode(e)){s.fivePage='home';s.notice='Primeiro abra a gincana. Depois criaremos as equipes e publicaremos as inscrições.';return;}
 await flushFive(i.guild);const latest=event(s);
 if(latest.teams.length!==(latest.teamCountLimit??5)){s.fivePage='teams';s.notice='Crie as cinco equipes. Depois voltaremos à publicação das inscrições.';return;}
 if(!readGincanaConfig(s.guildId).registration.channelId){if(!ctx.owner)throw userError('Peça ao dono para escolher o canal público com `zero.gincana canais` → Inscrições públicas → Salvar canais. Depois use `zero.gincana inscricao publicar`.');s.fivePage='channels';s.notice='Escolha o canal público de inscrições e salve para publicar.';return;}
 const options=await publicationOptions(i,s),fresh=await access(i,s);staffOnly(fresh);publishFiveSignup(s.guildId,latest.id,{...ctx,admin:fresh.admin},options);await flushFive(i.guild);s.resume=null;s.fivePage='signup';
 const task=event(s).outbox.find(t=>t.type==='five_signup'&&t.generation===event(s).enrollment.generation);s.notice=task?.status==='done'?`Inscrições publicadas em <#${task.channelId}>. Os pedidos chegarão nos canais privados de cada equipe.`:'A publicação foi salva. Estou concluindo o envio; use Atualizar para acompanhar. Confira as permissões do bot se continuar pendente.';
}
async function publicationOptions(i,s){
 const e=event(s),id=readGincanaConfig(i.guildId).registration.channelId;
 await validateFivePublicChannel(i.guild,id);
 await validateFiveResources(i.guild,e.id);
 const prior=event(s).outbox.find(t=>t.type==='five_signup'&&t.generation===event(s).enrollment.generation);
 if(prior?.status==='processing'||(prior?.deliveryStartedAt&&!prior.messageId))throw userError('O envio anterior ainda precisa ser confirmado. Use Atualizar e tente publicar novamente.');
 if(readGincanaConfig(i.guildId).registration.channelId!==id)throw userError('O canal mudou durante a preparação. Publique novamente.');
 return {renew:true};
}

async function validatePublicChannel(g,id){
 const ch=await g.channels.fetch(id),me=await g.members.fetchMe({force:true}),everyone=g.roles.everyone||await g.roles.fetch(g.id);
 if(!ch||ch.guildId!==g.id||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw userError('Escolha um canal de texto deste servidor.');
 if(!ch.permissionsFor(everyone)?.has(P.ViewChannel))throw userError('Esse canal é privado. Escolha um canal visível para os membros.');
 if(!ch.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks]))throw userError('Permita que o bot veja o canal, envie mensagens, leia o histórico e insira links.');return ch;
}
async function previewNotice(i,s){
 const embed={color:0xe85d98,title:noticeText(s.noticeTitle||'Aviso da comunidade'),description:noticeText(s.noticeDraft||'Escolha Editar descrição para escrever o aviso.'),footer:{text:'Prévia • visível só para você'}};
 if(s.noticeMedia)embed.image={url:'attachment://'+s.noticeMedia.name};
 const body=withPublicationMedia({embeds:[embed],allowedMentions:{parse:[]}},s.noticeMedia,{guildId:s.guildId,eventId:s.eventId});
 if(s.previewId){
  try{await i.webhook.editMessage(s.previewId,body);return;}catch(error){if(![10008,10015,50027].includes(Number(error.code)))throw error;}
 }
 s.previewId=(await i.followUp({...body,flags:MessageFlags.Ephemeral})).id;
}
async function decide(i,s,id,accept,ctx){
 const e=event(s),r=e?.enrollment.requests.find(r=>r.id===id);if(!r)throw userError('Solicitação indisponível.');
 if(accept){const member=await i.guild.members.fetch({user:r.userId,force:true});if(!member||member.user.bot)throw userError('A pessoa precisa continuar neste servidor para entrar na equipe.');}
 const a=await access(i,s);ctx={...ctx,admin:a.admin};const team=e.teams.find(t=>t.id===r.teamId);
 if(accept&&r.status==='pending'&&!a.admin&&(!team||r.kind==='leader'||![team.leaderId,team.viceId].includes(ctx.actorId)))throw userError('Você não pode aprovar este pedido.');
 const commit=()=>decideFiveRequest(i.guildId,e.id,id,accept,ctx);
 const result=accept&&r.status==='pending'?await joinWithRole(i.guild,e.id,r.teamId,r.userId,commit,{existing:true}):commit();s.requestId=null;s.notice=result.status==='accepted'?'Pessoa aceita na equipe. Cargo e acesso ao chat foram enfileirados para sincronização.':'Solicitação recusada.';return result;
}
async function publicInteraction(i){
 const [prefix,eid,target,action]=i.customId.split(':');if(!i.deferred&&!i.replied)await i.deferReply({flags:MessageFlags.Ephemeral});
 const a=await access(i),e=event(i);if(!fiveMode(e)||e.id!==eid)throw userError('Este painel pertence a uma gincana antiga. Use `zero.gincana` para abrir o painel atual.');
 const review=prefix==='r5p',task=e.outbox.find(t=>review?t.type==='five_request'&&t.requestId===target:t.type==='five_signup'&&t.generation===e.enrollment.generation);
 if(!task?.messageId||task.messageId!==i.message?.id||task.channelId!==i.channelId)throw userError('Esta mensagem não é o painel publicado da gincana. Abra um painel atual com `zero.gincana`.');
 if(!review&&(action!==e.enrollment.generation||i.channelId!==a.config.registration.channelId))throw userError('O canal de inscrições mudou. Use o painel atual em `zero.gincana`.');
 if(review){
  const r=e.enrollment.requests.find(r=>r.id===target),team=r&&e.teams.find(t=>t.id===r.teamId);
  if(!r||!team||team.reviewChannelId!==i.channelId||!['accept','reject'].includes(action))throw userError('Solicitação indisponível.');
  if(action==='accept'){
   const result=await decide(i,{guildId:i.guildId,eventId:e.id},r.id,true,context(i,a));
   await i.editReply({content:result.status==='accepted'?emoji('confirmacao')+' Pedido aceito.':'Este pedido já foi encerrado.',allowedMentions:{parse:[]}});
   return;
  }
  const s=session(i,{private:true,admin:a.admin,fivePage:'requests',teamId:team.id});await decide(i,s,r.id,false,context(i,a));s.message=await i.editReply({...buildFivePanel(s),flags:MessageFlags.IsComponentsV2})??await i.fetchReply?.();return;
 }
 const mode=target;
 if(mode==='team'&&!e.teams.some(t=>t.id===i.values?.[0]))throw userError('Selecione uma das cinco equipes.');
 const s=await privatePanel(i,{fivePage:mode==='team'?'team':mode==='mine'?'mine':mode==='home'?'home':'teams',teamId:mode==='team'?i.values[0]:undefined},a);if(s.consentRequired)return;
 if(mode==='team'){const id=i.values?.[0];if(!e.teams.some(t=>t.id===id))throw userError('Selecione uma das cinco equipes.');s.teamId=id;s.fivePage='team';}
 else if(mode==='leader')s.notice='Escolha uma equipe com vaga de líder e confirme Quero ser líder. Um administrador vai avaliar sua candidatura.';
 else if(!['mine','home'].includes(mode))throw userError('Opção indisponível.');
 await i.editReply(buildFivePanel(s));
}

export async function handleFiveInteraction(i){
 if(i.customId?.startsWith('dayaward:')){
  try{await i.deferReply({flags:MessageFlags.Ephemeral});const [,eid,page]=i.customId.split(':');if(event(i)?.id!==eid)throw userError('Esta premiação pertence a uma edição anterior.');await privatePanel(i,{fivePage:page==='team'&&!ownTeam(event(i),i.user.id)?'teams':page});}catch(error){await privateError(i,error);}return true;
 }
 if(await stageInteraction(i))return true;
 if(await handleCapacitySelect(i))return true;
 if(i.customId?.startsWith('g2:')&&i.customId.split(':')[2]==='fivehome'){try{getSession(i,'g2');if(!i.deferred&&!i.replied)await i.deferReply({flags:MessageFlags.Ephemeral});await privatePanel(i);}catch(error){await privateError(i,error);}return true;}
 if(!i.customId||!['f5:','s5p:','r5p:'].some(p=>i.customId.startsWith(p)))return false;let s,locked=false;
 try{
  if(!i.customId.startsWith('f5:')){await publicInteraction(i);return true;}
  const [,,action,target]=i.customId.split(':');s=getSession(i,'f5',{allowPublic:action==='open'});
  const modal=['new','createteams','noticeimage'].includes(action);
  if(!i.deferred&&!i.replied){if(action==='open'||action==='notifications')await i.deferReply({flags:MessageFlags.Ephemeral});else if(!modal)await i.deferUpdate();}
  let a=await access(i,s),ctx=context(i,a);
  if(action==='notifications'){await openNotificationPreferences(i,{eventId:s.eventId});return true;}
  if(action==='open'){const next=await privatePanel(i,{fivePage:s.fivePage,resume:s.resume},a);if(next.consentRequired)return true;if(s.resume==='publish'){await publish(i,next,ctx);await i.editReply(buildFivePanel(next));}return true;}
  if(!s.private)throw userError('Abra seu painel pessoal antes de continuar.');if(s.busy){await i.followUp({content:'Sua ação anterior ainda está sendo concluída. Aguarde a atualização do painel.',flags:MessageFlags.Ephemeral});return true;}s.busy=true;locked=true;
  if(ownerPages.has(action))ownerOnly(i);if(staffActions.has(action))staffOnly(a);
  if(['channels','presenters'].includes(action)){s.fivePage=action;s.configExpected=JSON.stringify(readGincanaConfig(i.guildId));}
  else if(action==='settingsmore'){if(i.values[0]==='advanced'){const {openConfigSection}=await import('../../commands/utilitys/config.js');await openConfigSection(i,'gincana');return true;}if(i.values[0]!=='reset')throw userError('Configuração inválida.');remember(s,{kind:'resetconfig',danger:true,expected:JSON.stringify(a.config),summary:'Redefinir as configurações deste servidor? A gincana será desativada e os canais/administradores voltarão ao padrão. Equipes, inscrições, pontos e resultados serão preservados. Depois, configure novamente em `zero.config automatica`.'});}
  else if(action==='enable'){operation(ctx,()=>setGincanaConfig(i.guildId,{enabled:true,gincanaFlowVersion:1}));s.notice='Gincana ativada. Agora abra a gincana e crie as cinco equipes.';s.fivePage='home';}
  else if(action==='writenotice'){
   staffOnly(a);if(!a.config.publicationChannelId)throw userError('Escolha o canal de avisos em zero.gincana canais.');
   s.noticeChannelId=a.config.publicationChannelId;s.fivePage='notice';await previewNotice(i,s);
  }
  else if(action==='cancelnotice'){staffOnly(a);s.previewId=null;s.noticeDraft=null;s.noticeTitle=null;s.noticeMedia=null;s.fivePage='publications';}
  else if(action==='noticefield'){
   staffOnly(a);if(s.fivePage!=='notice')throw userError('Abra Escrever aviso novamente.');
   const field=i.values[0],render=()=>buildFivePanel(s);
   s.render=async body=>{await i.editReply(body);await previewNotice(i,s);};
   if(field==='image'){await collectPublicationMedia(i,s,{authorize:async()=>{const accessNow=await access(i,s);staffOnly(accessNow);return context(i,accessNow);},apply:ref=>{s.noticeMedia=ref;},render});return true;}
   if(!['title','body'].includes(field))throw userError('Campo desconhecido.');
   const max=field==='title'?100:1500;
   await askInChat(i,'Envie '+(field==='title'?'o título':'a descrição')+' do aviso no chat com até '+max+' caracteres.',async value=>{
    staffOnly(await access(i,s));if(!value||value.length>max)throw userError('Use de 1 a '+max+' caracteres.');
    if(noticeText(value).length>(field==='title'?200:3800))throw userError('Reduza o texto ou a quantidade de emojis.');
    if(field==='title')s.noticeTitle=value;else s.noticeDraft=value;
    if(s.render)await s.render(render());else await s.message.edit(render());
    return 'Prévia atualizada.';
   });return true;
  }
  else if(action==='noticeimage'){staffOnly(a);if(!s.noticeDraft)throw userError('Escreva o aviso antes de adicionar a imagem.');await collectPublicationMedia(i,s,{authorize:async()=>{const a=await access(i,s);staffOnly(a);return context(i,a);},apply:ref=>{s.noticeMedia=ref;s.fivePage='notice';},render:()=>buildFivePanel(s)});return true;}
  else if(action==='removenoticeimage'){staffOnly(a);s.noticeMedia=null;s.fivePage='notice';await previewNotice(i,s);}
  else if(modal){
   if(action==='new'){await i.showModal(form(s,action,[['name','Nome da gincana',80,'']]));return true;}
   if(action==='createteams'){const e=event(s),remaining=(e.teamCountLimit??5)-e.teams.length;if(remaining<1)throw userError('As cinco equipes já foram criadas.');await i.showModal(form(s,action,[['names','Equipes separadas por vírgula',304,''],['limit','Máximo de membros por equipe (1 a 50)',2,String(a.config.maxMembersPerTeam)]]));return true;}
   if(!a.config.publicationChannelId){s.resume='notice';if(!ctx.owner)throw userError('O dono precisa escolher o canal em `zero.gincana canais` → Avisos gerais → Salvar canais.');s.fivePage='channels';await i.update(buildFivePanel(s));return true;}
   s.noticeChannelId=a.config.publicationChannelId;await i.showModal(form(s,action,[['body','Texto do aviso',1500,s.noticeDraft||'']]));return true;
  }else if(action==='input'){
   const f=s.form;if(!f||f.token!==target||Date.now()>f.expires)throw userError('Formulário expirado. Abra novamente pelo painel.');s.form=null;staffOnly(a);
   if(f.kind==='new'){openFiveGincana(i.guildId,i.fields.getTextInputValue('name'),ctx);s.eventId=event(s).id;s.fivePage='teams';s.notice='Gincana aberta. Agora crie as cinco equipes.';}
   else if(f.kind==='createteams'){if(JSON.stringify(f.teamIds)!==JSON.stringify(event(s).teams.map(t=>t.id)))throw userError('As equipes mudaram enquanto o formulário estava aberto. Atualize o painel e abra Criar equipes novamente.');const names=i.fields.getTextInputValue('names').split(',');createFiveTeams(i.guildId,s.eventId,names,ctx,i.fields.getTextInputValue('limit'));await flushFive(i.guild);s.fivePage='teams';s.notice='Equipes salvas. Os cargos, chats e canais de solicitações são criados automaticamente.';if(s.resume==='publish')await publish(i,s,{...ctx,operationId:ctx.operationId+':publish'});}
   else if(f.kind==='writenotice'){s.noticeDraft=i.fields.getTextInputValue('body').trim();s.fivePage='notice';s.notice=null;}
   else throw userError('Formulário inválido.');
  }else if(action==='channel'){if(!['registration','mission','publication'].includes(target))throw userError('Canal inválido.');s.channelDraft??={};s.channelDraft[target]=i.values[0];}
  else if(action==='savechannels'){
   const before=readGincanaConfig(i.guildId);if(s.configExpected&&s.configExpected!==JSON.stringify(before))throw userError('A configuração mudou. Reabra Canais e revise antes de salvar.');
   const d=s.channelDraft||{};for(const id of Object.values(d))await validatePublicChannel(i.guild,id);ownerOnly(i);
   if(JSON.stringify(readGincanaConfig(i.guildId))!==JSON.stringify(before))throw userError('A configuração mudou durante a validação. Reabra Canais.');
   operation(ctx,()=>setGincanaConfig(i.guildId,{...(d.registration?{registration:{...before.registration,channelId:d.registration}}:{}),...(d.mission?{missionChannelId:d.mission}:{}),...(d.publication?{publicationChannelId:d.publication}:{})}));s.channelDraft=null;s.configExpected=null;s.notice='Canais salvos para este servidor.';s.fivePage='settings';
   if(s.resume==='publish')await publish(i,s,{...ctx,operationId:ctx.operationId+':publish'});else if(s.resume==='notice'){s.resume=null;s.fivePage='publications';s.notice='Canal salvo. Use Escrever aviso para continuar.';}
  }else if(action==='presenter'){const day=Number(target);if(day<1||day>5||!Number.isInteger(day))throw userError('Dia inválido.');s.presenterDraft??=[...(a.config.presenterIds||[])];s.presenterDraft[day-1]=i.values[0];}
  else if(action==='savepresenters'){
   const ids=s.presenterDraft||a.config.presenterIds||[];if(ids.length!==5||new Set(ids).size!==5||ids.some(v=>!/^\d{17,20}$/.test(v||'')))throw userError('Escolha cinco apresentadores diferentes, um para cada dia.');
   const before=JSON.stringify(readGincanaConfig(i.guildId));if(s.configExpected&&s.configExpected!==before)throw userError('A configuração mudou. Reabra Apresentadores.');
   for(const id of ids){const member=await i.guild.members.fetch({user:id,force:true});if(!member||member.user.bot)throw userError('Os cinco apresentadores precisam ser pessoas deste servidor.');}
   ownerOnly(i);if(before!==JSON.stringify(readGincanaConfig(i.guildId)))throw userError('A configuração mudou durante a validação. Reabra Apresentadores.');
   operation(ctx,()=>setGincanaConfig(i.guildId,{presenterIds:ids}));operation({actorId:i.user.id,type:'presenter-access-sync',provisioning:true},()=>changeEvents(i.guildId,list=>{for(const e of list)if(fiveMode(e)){if(e.testSetup)e.testSetup.enabled=false;for(const t of e.teams){t.repairRevision=(t.repairRevision||0)+1;enqueueReviewSync(e,i.guildId,t.id);}}}));await flushFive(i.guild);s.configExpected=null;s.presenterDraft=null;s.fivePage='home';s.notice='Cinco apresentadores salvos. Eles podem preparar e apresentar os jogos.';
  }else if(action==='publish')await publish(i,s,ctx);
  else if(action==='togglesignup'){setFiveEnrollment(i.guildId,s.eventId,!event(s).enrollment.open,ctx);await flushFive(i.guild);s.fivePage='signup';}
  else if(action==='teamselect'||action==='team'){s.teamId=action==='teamselect'?i.values[0]:(target||ownTeam(event(s),i.user.id)?.id);if(!event(s)?.teams.some(t=>t.id===s.teamId))throw userError('Escolha uma das cinco equipes.');s.fivePage='team';s.notice=null;}
  else if(['apply','applyleader'].includes(action)){
   const t=event(s).teams.find(t=>t.id===target);if(!t)throw userError('Equipe indisponível.');remember(s,{kind:'apply',teamId:t.id,requestKind:action==='applyleader'?'leader':'member',summary:`Solicitar ${action==='applyleader'?'a vaga de líder':'entrada'} na **Equipe ${t.name.replace(/[@`*_~]/g,'')}**?\nSeu pedido será enviado ao canal privado da equipe e precisará de aprovação.`});
  }else if(action==='cancelrequest')remember(s,{kind:'cancelrequest',id:target,summary:'Cancelar sua solicitação? Você poderá escolher outra equipe enquanto as inscrições estiverem abertas.'});
  else if(action==='leave'){const t=ownTeam(event(s),i.user.id);if(!t)throw userError('Você não faz parte de uma equipe.');remember(s,{kind:'leave',teamId:t.id,expected:leadershipFingerprint(t),danger:true,summary:`Sair da Equipe ${t.name.replace(/[@`*_~]/g,'')}? Você perderá o acesso ao chat privado. Sua pontuação continuará registrada.`});}
  else if(action==='leadership'){s.teamId=target;s.fivePage='leadership';}
  else if(action==='repairresources'){if(!event(s).teams.some(t=>t.id===target))throw userError('Equipe indisponível.');remember(s,{kind:'repairresources',teamId:target,summary:'Preparar novamente os recursos desta equipe? O bot vai conferir cargos, chat e o canal privado de solicitações, atualizar as permissões e recriar recursos confirmados como apagados. Mensagens e canais existentes serão preservados. Criações com resposta incerta continuam exigindo reconciliação pela auditoria.'});}
  else if(action==='leaderselect'){
   if(!['leader','vice'].includes(target))throw userError('Função inválida.');const t=event(s).teams.find(t=>t.id===s.teamId),id=i.values[0];if(!t?.members.includes(id))throw userError('Escolha alguém que já faz parte desta equipe.');remember(s,{kind:'leadership',teamId:t.id,slot:target,userId:id,expected:leadershipFingerprint(t),summary:`Definir <@${id}> como ${target==='leader'?'líder':'vice'} da Equipe ${t.name.replace(/[@`*_~]/g,'')}? O acesso ao canal de solicitações será atualizado.`});
  }else if(action==='requests'){s.teamId=target||null;s.requestId=null;s.requestOffset=0;s.fivePage='requests';}
  else if(action==='requestselect'){s.requestId=i.values[0];s.fivePage='requests';}
  else if(action==='requestprev'||action==='requestnext'){s.requestOffset=Math.max(0,(s.requestOffset||0)+(action==='requestnext'?20:-20));s.requestId=null;}
  else if(['accept','reject'].includes(action)){await decide(i,s,target,action==='accept',ctx);s.fivePage='requests';}
  else if(action==='lifecycle'||action==='finish'){const e=event(s),verb=action==='finish'?'finalizar':{preparation:'iniciar',running:'pausar',paused:'retomar'}[e.status];if(!verb)throw userError('Essa gincana já foi encerrada.');remember(s,{kind:'lifecycle',verb,expected:e.status,danger:verb==='finalizar',summary:`${{iniciar:'Iniciar',pausar:'Pausar',retomar:'Retomar',finalizar:'Encerrar'}[verb]} a gincana?${verb==='iniciar'?' As inscrições serão fechadas; os jogos serão abertos individualmente por seus apresentadores.':verb==='finalizar'?' O resultado será preservado para consulta.':''}`});}
  else if(action==='automaticchannels'){const replacements=await planPrivateReplacements(i.guild);remember(s,{kind:'infrastructure',signature:setupSignature(readGincanaConfig(i.guildId)),replacePrivate:replacements,summary:`Criar os canais e categorias que faltam? Serão preparados inscrições, pistas, ranking, avisos, comandos, hall e logs.${replacements.length?` Serão criados ${replacements.length} novos recursos privados para substituir vínculos sem privacidade. Os antigos serão preservados.`:' Canais já vinculados serão preservados.'} A criação exige Gerenciar canais e cargos; avisos usam Gerenciar webhooks.`});}
  else if(action==='confirm'){
   const p=s.pending;if(!p){s.fivePage='mine';s.notice='Esta confirmação já foi concluída ou substituída. Confira sua inscrição abaixo.';await i.editReply(buildFivePanel(s));return true;}
   if(p.kind==='apply'){const r=requestFiveTeam(i.guildId,s.eventId,p.teamId,i.user.id,p.requestKind,ctx);await flushFive(i.guild);s.fivePage='mine';s.notice='Solicitação salva. A liderança ou administração analisará seu pedido.';}
   else if(p.kind==='cancelrequest'){cancelFiveRequest(i.guildId,s.eventId,p.id,ctx);await flushFive(i.guild);s.fivePage='mine';s.notice='Solicitação cancelada.';}
   else if(p.kind==='leave'){const t=ownTeam(event(s),i.user.id);if(!t||t.id!==p.teamId||leadershipFingerprint(t)!==p.expected)throw userError('A equipe mudou. Revise antes de sair.');await leaveWithRole(i.guild,s.eventId,t.id,i.user.id,()=>operation({...ctx,provisioning:true},()=>updateMember(i.guildId,s.eventId,t.id,'remove',i.user.id)));await flushFive(i.guild);s.fivePage='home';s.notice='Você saiu da equipe.';}
   else if(p.kind==='leadership'){staffOnly(a);await validateMember(i.guild,p.userId);a=await access(i,s);staffOnly(a);const t=event(s).teams.find(t=>t.id===p.teamId);if(leadershipFingerprint(t)!==p.expected)throw userError('A equipe mudou. Revise a liderança.');assignLeadership(i.guildId,s.eventId,p.teamId,p.slot,p.userId,{...ctx,admin:a.admin});await flushFive(i.guild);s.fivePage='team';s.notice='Liderança salva. Acesso às solicitações atualizado.';}
   else if(p.kind==='repairresources'){staffOnly(a);await repairFiveResources(i.guild,s.eventId,p.teamId,ctx);await flushFive(i.guild);s.teamId=p.teamId;s.fivePage='team';s.notice='Preparação solicitada. Confira o cargo, o chat e o canal de solicitações abaixo. Se continuar pendente, revise as permissões do bot e consulte `zero.gincana diagnostico`.';}
   else if(p.kind==='lifecycle'){staffOnly(a);if(p.verb==='iniciar')for(const id of [...(readGincanaConfig(i.guildId).presenterIds||[]),...event(s).teams.map(t=>t.leaderId).filter(Boolean)])await validateMember(i.guild,id);a=await access(i,s);staffOnly(a);if(event(s).status!==p.expected)throw userError('A situação da gincana mudou. Revise novamente.');operation(ctx,()=>transitionEvent(i.guildId,s.eventId,p.verb,ctx.owner));await flushFive(i.guild);s.fivePage='days';s.notice='Situação da gincana atualizada.';}
   else if(p.kind==='infrastructure'){ownerOnly(i);await createSetupInfrastructure(i.guild,i.user.id,{expectedSignature:p.signature,replacePrivate:p.replacePrivate});s.fivePage='settings';s.notice='Canais e categorias preparados. Confira os destinos em Canais.';}
   else if(p.kind==='resetconfig'){ownerOnly(i);const c=readGincanaConfig(i.guildId);if(JSON.stringify(c)!==p.expected)throw userError('A configuração mudou. Revise a redefinição novamente.');operation(ctx,()=>resetGincanaConfig(i.guildId,{preserveInternalBindings:true}));s.fivePage='home';s.notice='Configurações redefinidas. Os dados da competição foram preservados.';}
   else throw userError('Confirmação inválida.');s.pending=null;
  }else if(action==='cancel'){s.fivePage=s.pending?.previous||'home';s.pending=null;}
  else if(action==='game'){
   const spec=FIVE_GAMES.find(g=>g.key===i.values[0]);if(!spec)throw userError('Jogo inválido.');let id=event(s).days.find(d=>d.number===spec.day)?.gameId;
   if(a.admin)id=prepareFiveGame(i.guildId,s.eventId,spec.key,ctx);
   await openPrivateGames(i,{missionId:id,kindFilter:spec.kind,page:a.admin?'staff':undefined});return true;
  }else if(action==='missions'){if(!a.config.missionChannelId)throw userError('Escolha primeiro o canal público em `zero.gincana canais` → Pistas e missões → Salvar canais.');await openPrivateMission(i,{adminRequired:true});return true;}
  else if(action==='clues'){s.notice=a.config.missionChannelId?`Acompanhe as pistas em <#${a.config.missionChannelId}>. Os botões das missões permitem enviar suas entregas em privado.`:'As pistas ainda não foram publicadas. A administração escolherá o canal de missões.';s.fivePage='home';}
  else if(action==='sendnotice'){
   if(!s.noticeDraft||s.noticeChannelId!==a.config.publicationChannelId)throw userError('O texto ou canal do aviso mudou. Abra Escrever aviso e revise novamente.');
   const member=await i.guild.members.fetch({user:i.user.id,force:true});a=await access(i,s);staffOnly(a);if(s.noticeChannelId!==a.config.publicationChannelId)throw userError('O destino mudou. Revise o aviso novamente.');
   const id=publishAnnouncement(i.guildId,s.eventId,s.noticeDraft,{...ctx,admin:a.admin,title:s.noticeTitle,mediaRef:s.noticeMedia||null,author:{name:member.displayName||i.user.username,avatar:member.displayAvatarURL?.({extension:'png',size:128})||null}});s.previewId=null;s.noticeDraft=null;s.noticeTitle=null;s.noticeMedia=null;
   await processOutbox(i.guildId,{announcement:item=>deliverAnnouncement(i.guild,item)},{limit:50});s.fivePage='publications';s.notice=event(s).outbox.find(t=>t.type==='announcement'&&t.announcementId===id)?.status==='done'?'Aviso publicado com seu nome e avatar.':'Aviso salvo na fila de publicação. Confira o canal de avisos; use o diagnóstico se o envio continuar pendente.';
  }else if(['home','profile','teams','signup','mine','days','settings','publications','ranking'].includes(action)){s.fivePage=action;s.notice=null;if(action==='teams')s.teamId=null;}
  else if(action==='refresh'){await flushFive(i.guild);}
  else throw userError('Opção indisponível. Abra seu painel novamente.');
  await i.editReply(buildFivePanel(s));
 }catch(error){await privateError(i,error);}finally{if(locked)s.busy=false;}return true;
}

export async function handleFiveCommand(message,args=[]){
 const [raw,...rest]=args,action=raw?.toLowerCase();
 if(['equipes','equipe'].includes(action)&&rest.length===1&&rest[0].toLowerCase()==='listar'){await access(message);for(const embed of teamListEmbeds(event(message)))await message.channel.send({embeds:[embed],allowedMentions:{parse:[]}});return true;}
 if(action==='adicionar'){await addByRole(message,rest);return true;}
 if(action==='recrutar'||action==='vice'&&rest.length<=1){await teamPrompt(message,action,action==='recrutar'?rest.join(' '):undefined,action==='vice'?rest[0]:undefined);return true;}
 if(['status','stats','estatisticas'].includes(action)&&!rest.length){await access(message);const e=event(message);if(!e)throw userError('Abra uma gincana primeiro.');const controls=stageControls(e,message.member?.permissions?.has(P.Administrator),message.guildId);await message.reply({content:statusText(message.guildId,e),components:controls?[controls]:[],allowedMentions:{parse:[]}});return true;}
 if(action==='premiar'){const {awardDay}=await import('./dayAward.js');await awardDay(message,rest);return true;}
 if(['missao','missoes','entregas','minijogo','quiz','caca','anagrama','memoria','bingo'].includes(action))throw userError('Esse recurso foi encerrado. Consulte zero.gincana ajuda.');
 if(action==='ajuda'){const {openGincanaHelp}=await import('../../commands/utilitys/ajuda.js');await openGincanaHelp(message);return true;}
 if(action==='vercomo'){await openPreviewEntry(message);return true;}
 if(action==='minijogo'&&rest[0]==='publicar'&&usesFiveFlow(message.guildId)){const a=await access(message);staffOnly(a);const e=event(message),m=e?.missions.find(m=>m.id===rest[1]||String(m.number)===rest[1]);if(m?.engineVersion!==3)throw userError('Use `zero.gincana minijogo publicar <número>` e escolha um mini-jogo existente.');const {publishGameNow}=await import('./gamePublicPanels.js');const p=await publishGameNow(message.guild,e.id,m.id,{...context(message,a),username:message.author.username});await message.reply({content:p.messageId?`Mini-jogo publicado em <#${p.channelId}>.`:'Publicação salva. Confira permissões e acompanhe o painel do jogo.',allowedMentions:{parse:[],repliedUser:false}});return true;}
 if(action==='painel'&&rest[0]==='publicar'){const {requestFixedHub}=await import('./fixedPanels.js');const b=await requestFixedHub(message.guild,message.author.id);await message.reply({content:b?.phase==='ready'?`Painel fixo publicado em <#${b.channelId}>.`:'Publicação salva. Confira as permissões e atualize o painel.',allowedMentions:{parse:[],repliedUser:false}});return true;}
 if(!usesFiveFlow(message.guildId)&&!['abrir','canais','apresentadores'].includes(action))return false;
 const recognized=new Set([undefined,'perfil','menu','mena','rank','painel','meu','abrir','evento','criar','equipe','equipes','inscricao','inscricoes','solicitacoes','canais','apresentadores','dias','quiz','caca','anagrama','memoria','bingo','aviso','anuncio','iniciar','pausar','retomar','finalizar']);
 if(!recognized.has(action))return false;
 const readOnlyHome=!action||action==='painel'&&!rest.length;
 const a=await access(message,undefined,readOnlyHome),ctx=context(message,a),e=event(message),reply=content=>message.reply({content,allowedMentions:{parse:[],repliedUser:false}});
 if(action==='evento'){await reply('A gincana já é o evento. Use `zero.gincana abrir <nome>` para começar ou `zero.gincana` para continuar.');return true;}
 if(action==='abrir'){staffOnly(a);if(!rest.length){await openFiveEntry(message);return true;}openFiveGincana(message.guildId,rest.join(' '),ctx);await openFiveEntry(message,{fivePage:'teams'});return true;}
 if(action==='canais'||action==='apresentadores'){ownerOnly(message);await openFiveEntry(message,{fivePage:action==='canais'?'channels':'presenters'});return true;}
 if(action==='criar'||action==='equipe'&&rest[0]==='criar'){
  staffOnly(a);if(!fiveMode(e))throw userError('Primeiro abra a gincana: `zero.gincana abrir <nome>`.');const name=(action==='criar'?rest:rest.slice(1)).join(' ');if(!name)throw userError('Use `zero.gincana equipe criar <nome>`. O painel também permite criar as cinco equipes de uma vez.');const [teamList,limit,...extra]=name.split('|');if(extra.length)throw userError('Use zero.gincana equipe criar Azul, Verde | 10');createFiveTeams(message.guildId,e.id,teamList.split(','),ctx,limit?.trim());await flushFive(message.guild);await openFiveEntry(message,{fivePage:'teams'});return true;
 }
 if(action==='solicitacoes' && ['aceitar','recusar'].includes(rest[0])){
  if(!e || rest.length!==2)throw userError('Use zero.gincana solicitacoes aceitar|recusar <ID do pedido>.');
  const state={guildId:message.guildId,eventId:e.id};
  const result=await decide(message,state,rest[1],rest[0]==='aceitar',ctx);
  await reply(result.status==='accepted'?'Pedido aceito. Sincronizando cargo e acesso ao chat.':'Situação do pedido: '+result.status);return true;
 }
 if(['inscricao','inscricoes'].includes(action) && rest[0]==='cancelar'){
  if(!e)throw userError('A gincana ainda não abriu.');
  const pending=e.enrollment.requests.find(r=>r.userId===message.author.id&&r.status==='pending');
  if(!pending)throw userError('Você não tem pedido pendente.');
  cancelFiveRequest(message.guildId,e.id,pending.id,ctx);await flushFive(message.guild);
  await reply('Pedido cancelado.');return true;
 }
 if(action==='equipe')return false;
 if(['inscricao','inscricoes'].includes(action)&&!a.admin&&!rest.length){await openFiveEntry(message,{fivePage:'mine'});return true;}
 if(FIVE_GAMES.some(g=>g.key===action)){const spec=FIVE_GAMES.find(g=>g.key===action);if(!fiveMode(e))throw userError('A gincana ainda não abriu. Um administrador pode usar `zero.gincana abrir <nome>`.');const missionId=a.admin?prepareFiveGame(message.guildId,e.id,spec.key,ctx):e.days.find(d=>d.number===spec.day)?.gameId;if(rest[0]){if(rest[0]!=='publicar'||rest.length!==1)throw userError('Use `zero.gincana '+action+'` ou `zero.gincana '+action+' publicar`.');staffOnly(a);const {publishGameNow}=await import('./gamePublicPanels.js');const p=await publishGameNow(message.guild,e.id,missionId,{...ctx,username:message.author.username});await reply(p.messageId?`Mini-jogo publicado em <#${p.channelId}>.`:'Publicação salva. Confira as permissões do canal.');return true;}await openGameEntry(message,{kindFilter:spec.kind,missionId,page:a.admin?'staff':undefined});return true;}
 const page={perfil:'profile',menu:'home',mena:'home',rank:'ranking',equipes:'teams',inscricao:'signup',inscricoes:'signup',solicitacoes:'requests',dias:'days',aviso:'publications',anuncio:'publications',anuncios:'publications',iniciar:'days',pausar:'days',retomar:'days',finalizar:'days'}[action]||'home';
 if(['signup','publications'].includes(page))staffOnly(a);
 if(['inscricao','inscricoes'].includes(action)&&rest[0]&&!['publicar','abrir','fechar'].includes(rest[0]))throw userError('Use `zero.gincana inscricao publicar` ou `zero.gincana inscricao fechar`.');
 if(['inscricao','inscricoes'].includes(action)&&rest[0]==='publicar'&&fiveMode(e)&&e.teams.length===(e.teamCountLimit??5)&&a.config.registration.channelId){
  await flushFive(message.guild);const options=await publicationOptions(message,message),fresh=await access(message);staffOnly(fresh);publishFiveSignup(message.guildId,e.id,{...ctx,admin:fresh.admin},options);await flushFive(message.guild);const task=event(message).outbox.find(t=>t.type==='five_signup'&&t.generation===event(message).enrollment.generation);
  await reply(task?.status==='done'?`✅ Inscrições publicadas em <#${task.channelId}>. As pessoas já podem escolher a equipe.`:'📝 Painel salvo para publicação. Confira a preparação em `zero.gincana` → Inscrições e atualize para acompanhar o envio.');return true;
 }
 if(['inscricao','inscricoes'].includes(action)&&rest[0]==='fechar'){if(!e)throw userError('Abra a gincana primeiro com `zero.gincana abrir <nome>`.');setFiveEnrollment(message.guildId,e.id,false,ctx);await flushFive(message.guild);}
 if(readOnlyHome){await sendPanelView(()=>openFiveEntry(message,{fivePage:page},a));return true;}
 await openFiveEntry(message,{fivePage:page,...(['inscricao','inscricoes'].includes(action)&&['publicar','abrir'].includes(rest[0])?{resume:'publish'}:{})},rest.length?undefined:a);return true;
}
