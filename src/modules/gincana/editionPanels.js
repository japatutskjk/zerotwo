import {stateLabel,kindLabel,dateLabel} from './presentation.js';
import {randomUUID} from 'node:crypto';
import {newSession,getSession,decoratedContainer,footer,text,row,button,payload,MessageFlags,privateError,ButtonStyle} from '../../services/panels.js';
import {requireAccess} from './access.js';
import {isOwner} from '../../services/guildConfig.js';
import {eventById} from './registrationService.js';
import {editEvent,transitionEvent} from './eventService.js';
import {operation} from './operationContext.js';
import {importMyroth,MYROTH_RULES} from './myrothTemplate.js';
import {userError} from '../../services/chatPrompt.js';
import {form,short} from './ui.js';
import {paginate} from './rankingService.js';
import {flushTeams,provisioningSummary} from './provisioningService.js';
const make=(source,mode,eventId,extra={})=>newSession('ef1',{...source,author:source.author||source.user},{mode,eventId,offset:0,...extra});
export async function openEditionEntry(message,mode,eventId){await requireAccess(message.guild,message.author.id,message.channel,true);if(['template','reopen'].includes(mode)&&!isOwner(message.guild,message.author.id))throw userError('Somente donos podem importar ou reabrir edições.');const s=make(message,mode,eventId);s.message=await message.channel.send({...payload(footer(decoratedContainer(s,'## 📅 Edição da gincana').addTextDisplayComponents(text('Consulte e confirme esta operação no painel privado.')).addActionRowComponents(row(button(s,'open','🔐 Abrir edição'))),s)),flags:MessageFlags.IsComponentsV2});return s;}
export function buildEditionPanel(s){
 const event=eventById(s.guildId,s.eventId),box=decoratedContainer(s,'## 📅 GINCANA • EDIÇÃO');
 if(s.mode==='template'){
  box.addTextDisplayComponents(text('**Prévia — Guerra dos Clãs / Myroth**\nCriará uma edição nova em preparação e a selecionará como corrente, com Rubro, Ônix, Eclipse e Abismo. Quatro cargos/canais privados serão enfileirados conforme a configuração de recursos.\n15–21/11/2026 · seis planos competitivos em 16–21/11. Tesouro: 3×10, sem colocação. Roteiro: 180 + até 5 de espírito esportivo; sem teto global.\nPlanos são dados para as próximas fases, sem missões executáveis, pontos, jobs ou abertura automática. Datas passadas nunca são executadas. Não cria canais públicos/categorias.\n'+MYROTH_RULES));
  box.addActionRowComponents(row(button(s,'confirm','Confirmar importação',ButtonStyle.Danger).setDisabled(!!s.done)));
 }else if(s.mode==='history'){
  if(!event)throw userError('Edição não encontrada.');const part=paginate(event.history||[],s.offset,1);s.offset=part.page;
  const record=part.items[0];box.addTextDisplayComponents(text(`**${short(event.name)}** · revisão ${part.page+1}/${part.pages}\n${record?`Encerramento: ${record.at}\nCampeão: ${record.champion?.status==='determined'?`equipe ${record.champion.teamId}`:record.champion?.status||'Sem registro legado'}\n${record.ranking.map(t=>`#${t.number} ${short(t.name,45)}: ${t.points}`).join('\n')}\nSelo: ${record.checksum||'Snapshot legado sem selo'}`:'Nenhum encerramento registrado.'}`));
  box.addActionRowComponents(row(button(s,'prev','Anterior').setDisabled(!part.page),button(s,'next','Próxima').setDisabled(part.page===part.pages-1)));
 }else{
  if(!event)throw userError('Edição não encontrada.');box.addTextDisplayComponents(text(`**${short(event.name)}** · ID ${event.id}\n${s.mode==='reopen'?'Reabrir voltará a edição para pausado, preservando snapshots anteriores e criando nova revisão. Não altera a edição corrente. É obrigatório justificar em privado.':'Editar nome e descrição desta edição, preservando IDs e dados.'}${s.pending?'\n'+s.pending.summary:''}`));
  box.addActionRowComponents(row(button(s,'input',s.mode==='reopen'?'Informar justificativa':'Editar dados').setDisabled(!!s.done)));
  if(s.pending)box.addActionRowComponents(row(button(s,'confirm','Confirmar e salvar',ButtonStyle.Danger).setDisabled(!!s.done),button(s,'cancel','Cancelar')));
 }
 if(s.notice)box.addTextDisplayComponents(text(s.notice));return payload(footer(box,s));
}
export async function handleEditionInteraction(i){
 if((!i.isMessageComponent?.()&&!i.isModalSubmit?.())||!i.customId?.startsWith('ef1:'))return false;let s,locked=false;
 try{
  s=getSession(i,'ef1');const a=i.customId.split(':')[2];await requireAccess(i.guild,i.user.id,i.channel,true);if(['template','reopen'].includes(s.mode)&&!isOwner(i.guild,i.user.id))throw userError('Somente donos podem executar esta operação.');
  if(a==='open'){await i.deferReply({flags:MessageFlags.Ephemeral});s=make(i,s.mode,s.eventId,{private:true});await i.editReply({...buildEditionPanel(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return true;}
  if(!s.private||s.done)throw userError('Abra um novo painel privado.');if(s.busy)throw userError('Aguarde a operação anterior.');s.busy=true;locked=true;
  const event=eventById(i.guildId,s.eventId);
  if(a==='input'){
   s.formToken=randomUUID().slice(0,12);s.formExpires=Math.min(s.expires,Date.now()+600000);s.expected=event?.version;
   await i.showModal(form(s,'saveinput',s.mode==='reopen'?'Justificar reabertura':'Editar edição',s.mode==='reopen'?[['reason','Justificativa privada','Por que reabrir?',true,true]]:[['name','Nome','Nome da edição',true,false,event?.name],['description','Descrição (ou -)','Descrição',true,true,event?.description||'-']],s.formToken));return true;
  }
  await i.deferUpdate();
  if(a==='saveinput'){
   if(!s.formToken||s.formToken!==i.customId.split(':')[3]||Date.now()>s.formExpires)throw userError('Formulário expirado.');s.formToken=null;
   const value=k=>i.fields.getTextInputValue(k).trim();s.pending=s.mode==='reopen'?{reason:value('reason'),summary:'Confirmar reabertura com a justificativa informada?'}:{name:value('name'),description:value('description')==='-'?'':value('description'),summary:`Salvar nome ${short(value('name'))} e descrição?`};
  }else if(a==='confirm'){
   await requireAccess(i.guild,i.user.id,i.channel,true);const owner=isOwner(i.guild,i.user.id),ctx={actorId:i.user.id,operationId:`int:${i.id}`,reason:s.pending?.reason,reasonPrivate:s.mode==='reopen',type:s.mode==='reopen'?'event-reopen':'event-edit'};
   if(s.mode==='template'){const id=importMyroth(i.guildId,{...ctx,owner,confirmed:true});s.done=true;await flushTeams(i.guild);s.notice=`Modelo salvo em preparação. ${eventById(i.guildId,id).teams.map(t=>`#${t.number}: ${provisioningSummary(t)}`).join(' ')}`;}
   else{if(!s.pending||event?.version!==s.expected)throw userError('A edição mudou. Revise o formulário.');operation(ctx,()=>s.mode==='reopen'?transitionEvent(i.guildId,s.eventId,'reabrir',owner,s.pending.reason):editEvent(i.guildId,s.eventId,s.pending.name,s.pending.description));s.done=true;s.notice='Alteração salva e auditada. A seleção da edição corrente foi preservada.';}
  }else if(a==='cancel')s.pending=null;else if(a==='prev'||a==='next')s.offset=Math.max(0,s.offset+(a==='next'?1:-1));else throw userError('Ação inválida.');
  await i.editReply(buildEditionPanel(s));
 }catch(error){await privateError(i,error);}finally{if(locked)s.busy=false;}return true;
}
