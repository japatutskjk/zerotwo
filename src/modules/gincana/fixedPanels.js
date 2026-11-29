import {randomUUID,createHash} from 'node:crypto';
import {ChannelType,PermissionFlagsBits as P,ButtonBuilder,ButtonStyle,MessageFlags} from 'discord.js';
import {jsonStore} from '../../services/jsonStore.js';
import {readGincanaConfig,isGincanaAdmin} from '../../services/guildConfig.js';
import {container,text,row,payload,privateError} from '../../services/panels.js';
import {emojis,emoji} from '../../services/emojis.js';
import {userError} from '../../services/chatPrompt.js';
import {reportCommandError} from '../../services/errorReporter.js';

const store=jsonStore('config.json'),running=new Set();
export const fixedHub=guildId=>store.read(guildId,{}).fixedPanels?.hub||null;
function save(gid,generation,change){store.change(gid,{},value=>{if(value.fixedPanels?.hub?.generation!==generation)return;change(value.fixedPanels.hub);});}
export async function publicPanelChannel(guild,id){
 const ch=id?await guild.channels.fetch(id):null,me=await guild.members.fetchMe({force:true}),everyone=guild.roles.everyone||await guild.roles.fetch(guild.id);
 if(!ch?.send||ch.guildId!==guild.id||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw userError('Escolha o canal em `zero.config gincana` → Painéis fixos → Salvar alterações.');
 if(!ch.permissionsFor(everyone)?.has(P.ViewChannel))throw userError('O painel precisa de um canal visível aos participantes. Escolha outro em Painéis fixos.');
 if(!ch.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks]))throw userError('Permita Ver canal, Enviar mensagens, Ler histórico e Inserir links ao bot neste canal.');return ch;
}
export function fixedHubPayload(guildId,binding){
 const box=container(`# ${emoji('trofeurosa')} Gincana`);
 box.addTextDisplayComponents(text('> Conheça as equipes, acompanhe os desafios e veja a classificação. Abra seu painel pessoal para participar com as opções do seu perfil.'));
 box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`fh1:${guildId}:${binding.generation}`).setLabel('Abrir meu painel').setEmoji(emojis.trofeurosa).setStyle(ButtonStyle.Primary)));
 box.addTextDisplayComponents(text('-# Este painel é fixo. As informações pessoais e administrativas abrem em uma resposta privada.'));return {...payload(box),flags:MessageFlags.IsComponentsV2};
}
export async function requestFixedHub(guild,actorId){
 if(!await isGincanaAdmin(guild,actorId))throw userError('Somente administradores e apresentadores podem publicar o painel da gincana.');
 const config=readGincanaConfig(guild.id);if(!config.enabled)throw userError('Ative a gincana em `zero.config automatica` antes de publicar.');
 const channelId=config.publicPanels?.hubChannelId,channel=await publicPanelChannel(guild,channelId),prior=fixedHub(guild.id);let recreate=true;
 if(running.has(guild.id)||prior?.claimAt&&!prior.messageId)throw userError('A publicação anterior ainda está sendo confirmada. Aguarde antes de publicar novamente.');

 if(!await isGincanaAdmin(guild,actorId)||readGincanaConfig(guild.id).publicPanels?.hubChannelId!==channelId)throw userError('A permissão ou canal mudou. Revise a publicação.');
 store.change(guild.id,{},value=>{const old=value.fixedPanels?.hub;if(JSON.stringify(old||null)!==JSON.stringify(prior))throw userError('Outra publicação está em andamento. Atualize o painel.');value.fixedPanels??={};value.fixedPanels.hub=!old||old.channelId!==channelId||recreate?{generation:randomUUID(),channelId,phase:'pending',messageId:null,claimAt:null,attempts:0,nextAttemptAt:0,actorId}:{...old,phase:'pending',nextAttemptAt:0,attempts:0,actorId};});
 await deliverFixedHub(guild);return fixedHub(guild.id);
}
async function fetchMessage(channel,id){try{return id?await channel.messages.fetch(id):null;}catch(error){if(Number(error.code)===10008)return null;throw error;}}
export async function deliverFixedHub(guild){
 if(running.has(guild.id))return;const b=fixedHub(guild.id);if(!b||!['pending','creating'].includes(b.phase)||b.nextAttemptAt>Date.now())return;
 running.add(guild.id);
 try{
  if(!readGincanaConfig(guild.id).enabled)return;
  const channel=await publicPanelChannel(guild,b.channelId),tag=`fh1:${guild.id}:${b.generation}`;let message=await fetchMessage(channel,b.messageId);
  if(b.messageId&&!message){save(guild.id,b.generation,v=>{v.phase='repair_required';v.lastFailure='message_deleted';});return;}
  if(!message&&b.claimAt){const recent=await channel.messages.fetch({limit:100});const found=recent.filter(m=>m.author?.id===guild.client.user.id&&JSON.stringify(m.components||[]).includes(tag));if(found.size!==1){save(guild.id,b.generation,v=>{v.phase='repair_required';v.lastFailure='delivery_uncertain';});return;}message=found.first();}
  if(readGincanaConfig(guild.id).publicPanels?.hubChannelId!==b.channelId||fixedHub(guild.id)?.generation!==b.generation)throw userError('O canal mudou durante a publicação. Publique novamente no destino atual.');
  const body=fixedHubPayload(guild.id,b);
  if(message){if(message.author?.id!==guild.client.user.id)throw userError('Mensagem vinculada não pertence ao bot.');await message.edit(body);}
  else{save(guild.id,b.generation,v=>{v.phase='creating';v.claimAt??=new Date().toISOString();});try{message=await channel.send({...body,nonce:createHash('sha256').update(tag).digest('hex').slice(0,24),enforceNonce:true});}catch(error){if([400,403,404,429].includes(Number(error.status)))save(guild.id,b.generation,v=>{v.claimAt=null;v.phase='pending';});throw error;}}
  save(guild.id,b.generation,v=>{v.phase='ready';v.messageId=message.id;v.lastFailure=null;});
 }catch(error){save(guild.id,b.generation,v=>{v.attempts=(v.attempts||0)+1;v.phase=v.attempts>=5?'repair_required':v.claimAt?'creating':'pending';v.nextAttemptAt=Date.now()+Math.max(5000,(Number(error.retry_after)||0)*1000);v.lastFailure='publication_failed';});void reportCommandError(error,{guild,client:guild.client,actorId:b.actorId},{command:'gincana',action:'fixed_panel_publish'});throw error;}
 finally{running.delete(guild.id);}
}
export async function handleFixedHubInteraction(i){
 if(!i.customId?.startsWith('fh1:'))return false;
 try{if(!i.deferred&&!i.replied)await i.deferReply({flags:MessageFlags.Ephemeral});const [,guildId,generation]=i.customId.split(':'),b=fixedHub(i.guildId),c=readGincanaConfig(i.guildId);if(guildId!==i.guildId||b?.generation!==generation||b.messageId!==i.message?.id||b.channelId!==i.channelId||c.publicPanels?.hubChannelId!==i.channelId)throw userError('Este painel foi substituído. Use `zero.gincana` ou o painel fixo atual.');const {openPrivateFive}=await import('./gincanaFivePanels.js');await openPrivateFive(i);}catch(error){await privateError(i,error);}return true;
}
export function startFixedPanels(client){let busy=false;const tick=async()=>{if(busy)return;busy=true;try{for(const guild of client.guilds.cache.values())await deliverFixedHub(guild).catch(()=>{});}finally{busy=false;}};const timer=setInterval(tick,5000);timer.unref();void tick();return()=>clearInterval(timer);}
