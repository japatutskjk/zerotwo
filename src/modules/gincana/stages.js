import {leaderRoleId} from './functionRoles.js';
import {recruitmentTeam,joinWithRole} from './roster.js';
import {ActionRowBuilder,ButtonBuilder,ButtonStyle,ChannelType,ContainerBuilder,MessageFlags,ModalBuilder,PermissionFlagsBits as P,TextInputBuilder,TextInputStyle} from 'discord.js';
import {getEvent,ownTeam,validateMember} from '../../services/gincanaService.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {changeEvents} from '../../services/gincanaStore.js';
import {userError} from '../../services/chatPrompt.js';
import {updateMember} from './teamService.js';
import {assignLeadership} from './leadershipService.js';
import {requireAccess} from './access.js';
import {ranking} from './rankingService.js';

const myroth='1488578511563395194', lastDay=Math.floor(Date.parse('2026-12-06T00:00:00-03:00')/1000);
const locks=new Set(), prompts=new Set();
const row=(...items)=>new ActionRowBuilder().addComponents(...items);
const button=(id,label,style=ButtonStyle.Secondary)=>new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const current=(gid,id)=>{const e=getEvent(gid);if(!e||id&&e.id!==id||!readGincanaConfig(gid).enabled)throw userError('Abra o painel da gincana atual.');return e;};
const mutable=e=>{if(e.emergency?.active||['finished','archived'].includes(e.status))throw userError('Esta gincana está em manutenção ou encerrada.');};
const leader=(e,uid)=>{mutable(e);const t=ownTeam(e,uid);if(t?.leaderId!==uid)throw userError('Somente o líder da equipe pode usar este comando.');return t;};
const room=(gid,t)=>{if(t.members.length>=(t.maxMembers??readGincanaConfig(gid).maxMembersPerTeam))throw userError('Sua equipe está cheia.');};
export async function viceAuthority(m,e,t){
 const actor=m.author.id;
 const member=await m.guild.members.fetch({user:actor,force:true});
 const access=await requireAccess(m.guild,actor,m.channel,false,member);
 if(access.admin||member.permissions?.has(P.Administrator))return {admin:true};
 const bound=leaderRoleId(m.guildId);
 if(t?.leaderId!==actor||!bound||!member.roles.cache.has(bound))throw userError('Para designar vice, você precisa estar cadastrado como líder desta equipe e ter o cargo Líder no Discord.');
 return {leaderNomination:true};
}
export async function teamPrompt(m,action,role,direct){
 const gid=m.guildId,uid=m.author.id,e=current(gid),key=[gid,m.channelId,uid].join(':');
 const access=await requireAccess(m.guild,uid,m.channel);
 if(!role&&(access.admin||m.member?.permissions?.has(P.Administrator))&&!ownTeam(e,uid)){
  await m.reply('Mencione o cargo da equipe que você quer gerenciar.');
  const answer=(await m.channel.awaitMessages({filter:r=>r.author.id===uid&&!r.content.startsWith('zero.'),max:1,time:60000})).first();
  if(!answer||answer.content.trim().toLowerCase()==='cancelar')return m.reply('Recrutamento encerrado.');
  role=answer.content.trim();
 }
 const t=await recruitmentTeam(m,e,role);if(action==='recrutar')room(gid,t);else await viceAuthority(m,e,t);
 if(prompts.has(key))throw userError('Responda primeiro à solicitação anterior.');
 prompts.add(key);
 try{
  let input=direct;
  if(!input){await m.reply('Mencione a pessoa ou envie o ID dela neste chat. Para sair, envie `cancelar`.');
  const reply=(await m.channel.awaitMessages({filter:r=>r.author.id===uid&&!r.content.startsWith('zero.'),max:1,time:60000})).first();
  if(!reply||reply.content.trim().toLowerCase()==='cancelar')return m.reply('Operação encerrada.');
  input=reply.content.trim();}
  const id=await validateMember(m.guild,input);
  const fresh=current(gid,e.id),team=await recruitmentTeam(m,fresh,role);if(team.id!==t.id)throw userError('Sua equipe mudou.');
  if(action==='vice'){assignLeadership(gid,e.id,t.id,'vice',id,{actorId:uid,...await viceAuthority(m,fresh,team),operationId:'vice:'+m.id});return m.reply({content:'Vice da equipe '+t.name+' atualizado para <@'+id+'>.',allowedMentions:{parse:[]}});}
  room(gid,team);if(ownTeam(fresh,id))throw userError('Essa pessoa já pertence a uma equipe.');
  const box=new ContainerBuilder().addTextDisplayComponents(x=>x.setContent('**Convite para a equipe '+t.name+'**\n<@'+id+'>, você tem um minuto para decidir.'));
  box.addActionRowComponents(row(button('recruit:yes','Aceitar',ButtonStyle.Success),button('recruit:no','Recusar')));
  const post=await m.channel.send({flags:MessageFlags.IsComponentsV2,components:[box],allowedMentions:{users:[id]}});
  let decided=false;
  const collector=post.createMessageComponentCollector({time:60000});
  collector.on('collect',async i=>{
   try{
    if(i.user.id!==id||decided){await i.reply({content:'Somente a pessoa convidada pode responder a este convite.',flags:MessageFlags.Ephemeral}).catch(()=>{});return;}
    decided=true;collector.stop('decided');await i.deferUpdate();
    let result='Convite recusado.';
    if(i.customId==='recruit:yes'){await validateMember(m.guild,id);const active=current(gid,e.id),latest=await recruitmentTeam(m,active,role);if(latest.id!==t.id||ownTeam(active,id))throw userError('A equipe ou o vínculo da pessoa mudou.');room(gid,latest);await joinWithRole(m.guild,e.id,t.id,id,()=>updateMember(gid,e.id,t.id,'add',id));result='<@'+id+'> entrou na equipe **'+t.name+'**.';}
    await post.edit({components:[new ContainerBuilder().addTextDisplayComponents(x=>x.setContent(result))],allowedMentions:{parse:[]}});
   }catch(err){await post.edit({components:[new ContainerBuilder().addTextDisplayComponents(x=>x.setContent(err.publicMessage||'Não foi possível concluir o convite.'))]}).catch(()=>{});}
  });collector.on('end',(_,reason)=>{if(reason==='time')void post.edit({components:[new ContainerBuilder().addTextDisplayComponents(x=>x.setContent('Convite expirado.'))]}).catch(()=>{});});
 }finally{prompts.delete(key);}
}
const admin=async(g,u)=>{const m=await g.members.fetch(u);if(!m.permissions.has(P.Administrator))throw userError('Requer a permissão Administrador do Discord.');};
const completed=e=>new Set([...Object.keys(e.dayAwards||{}),...Object.entries(e.stageDays||{}).filter(([,s])=>s.phase==='closed').map(([d])=>d)]);
export function statusText(gid,e){
 const done=completed(e),list=ranking(e),leaders=list.filter(t=>t.points===list[0]?.points);
 return '**'+done.size+' de 5 dias concluídos · '+Math.max(0,5-done.size)+' restantes**\n'+(leaders.length?'Na liderança: '+leaders.map(t=>t.name).join(' e '):'Equipes ainda não definidas')+'\n'+list.map(t=>t.name+' · **'+t.points+' pts**').join('\n')+'\n\n'+[1,2,3,4,5].map(d=>'Dia '+d+' · '+(e.teams.find(t=>t.id===e.dayAwards?.[d]?.teamId)?.name||(done.has(String(d))?'Encerrado · aguardando resultado':e.stageDays?.[d]?.phase==='open'?'Em andamento':'Aguardando'))).join('\n')+(gid===myroth?'\nEncerramento <t:'+lastDay+':R> · <t:'+(lastDay-1)+':F>':'');
}
export function stageControls(e,isAdmin,gid){
 const items=[];if(isAdmin)items.push(button('stage:open:'+e.id,'Abrir dia',ButtonStyle.Primary),button('stage:close:'+e.id,'Fechar dia',ButtonStyle.Danger));
 if(gid===myroth)items.push(button('stage:ask:'+e.id,'Tirar dúvida'));return items.length?row(...items):null;
}
export async function stageChange(g,uid,action,name,number){
 await admin(g,uid);const e=current(g.id);mutable(e);if(locks.has(g.id))throw userError('Uma etapa está sendo atualizada.');locks.add(g.id);
 const save=(day,patch)=>changeEvents(g.id,es=>{const event=es.find(x=>x.id===e.id);event.stageDays??={};Object.assign(event.stageDays[day]??={},patch);});
 try{
  const active=Object.entries(e.stageDays||{}).find(([,x])=>!['closed','aborted'].includes(x.phase));
  if(action==='close'){
   if(!active)throw userError('Não há etapa aberta.');const [d,s]=active;save(d,{phase:['opening','aborting'].includes(s.phase)?'aborting':'closing'});
   for(const id of [s.text,s.voice].filter(Boolean)){try{await g.channels.delete(id,'Encerramento do dia '+d);}catch(err){if(err.code!==10003)throw err;}}
   if(s.phase==='opening'||s.phase==='aborting')save(d,{phase:'aborted'});else save(d,{phase:'closed'});return 'Dia '+d+' encerrado.';
  }
  const day=number??[1,2,3,4,5].find(d=>!completed(e).has(String(d)));
  if(active||!Number.isInteger(day)||day<1||day>5||completed(e).has(String(day)))throw userError('Escolha um dia livre de 1 a 5 e feche qualquer etapa aberta.');
  const label=String(name||'').trim().replace(/\s+/g,'-');if(!label||label.length>85)throw userError('Informe um nome de canal com até 85 caracteres.');
  const announcements=await g.channels.fetch(readGincanaConfig(g.id).publicationChannelId||'0').catch(()=>null);if(!announcements?.isSendable())throw userError('Configure o canal de anúncios primeiro.');
  save(day,{phase:'opening',text:null,voice:null});const channelName='🎮・'+label;
  const chat=await g.channels.create({name:channelName,type:ChannelType.GuildText,rateLimitPerUser:5,permissionOverwrites:[{id:g.id,deny:[P.BypassSlowmode]}]});save(day,{text:chat.id});
  const voice=await g.channels.create({name:channelName,type:ChannelType.GuildVoice});save(day,{voice:voice.id});
  await voice.setPosition(0);await chat.setPosition(0);
  const roles=e.teams.map(t=>t.roleId).filter(Boolean);
  await announcements.send({flags:MessageFlags.IsComponentsV2,components:[{type:10,content:'@everyone '+roles.map(id=>'<@&'+id+'>').join(' ')},new ContainerBuilder().addTextDisplayComponents(t=>t.setContent('## Dia '+day+' · '+label)).addActionRowComponents(row(...[[chat,'Ir até o chat'],[voice,'Entrar no canal de voz']].map(([ch,l])=>new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(ch.url).setLabel(l))))],allowedMentions:{parse:['everyone'],roles}});
  save(day,{phase:'open'});return 'Dia '+day+' aberto em <#'+chat.id+'>.';
 }finally{locks.delete(g.id);}
}
export async function stageInteraction(i){
 if(!i.customId?.startsWith('stage:'))return false;
 const [,action,eid]=i.customId.split(':');try{
  const e=current(i.guildId,eid);
  if(['open','ask'].includes(action)){
   if(action==='open'&&!i.memberPermissions.has(P.Administrator))throw userError('Somente administradores podem abrir etapas.');
   const modal=new ModalBuilder().setTitle(action==='open'?'Abrir etapa':'Tirar dúvida').setCustomId('stage:'+action+'submit:'+eid);
   const fields=action==='open'?[['name','Nome do canal',85],['day','Número do dia (1 a 5)',1]]:[['question','Sua dúvida',1000]];
   for(const [id,label,max] of fields)modal.addComponents(row(new TextInputBuilder().setCustomId(id).setLabel(label).setMaxLength(max).setRequired(true).setStyle(id==='question'?TextInputStyle.Paragraph:TextInputStyle.Short)));
   await i.showModal(modal);
  }else{
   await i.deferReply({flags:MessageFlags.Ephemeral});
   if(action==='asksubmit'){await requireAccess(i.guild,i.user.id,i.channel);if(i.guildId!==myroth)throw userError('Canal de dúvidas indisponível.');const ch=await i.guild.channels.fetch('1577150715519041722');await ch.send({content:'**Dúvida da gincana** · <@'+i.user.id+'>\n'+i.fields.getTextInputValue('question'),allowedMentions:{parse:[]}});await i.editReply('Dúvida enviada à organização.');}
   else await i.editReply(await stageChange(i.guild,i.user.id,action==='close'?'close':'open',i.fields?.getTextInputValue('name'),action==='opensubmit'?Number(i.fields.getTextInputValue('day').trim()):undefined));
  }
 }catch(err){const content=err.publicMessage||'Não foi possível concluir a etapa. Confira as permissões dos canais.';if(i.deferred)await i.editReply(content);else await i.reply({content,flags:MessageFlags.Ephemeral});}return true;
}
