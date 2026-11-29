import {getEvent} from '../../services/gincanaService.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {changeEvents} from '../../services/gincanaStore.js';
import {operation} from './operationContext.js';
import {processOutbox} from './outboxService.js';
import {deliverAnnouncement} from './announcementsService.js';
import {StringSelectMenuBuilder,ModalBuilder,TextInputBuilder,LabelBuilder,TextInputStyle} from 'discord.js';
import {randomUUID} from 'node:crypto';
import {row,button,text,MessageFlags,customId} from '../../services/panels.js';
import {draftConfig,stageConfig} from './configDraft.js';
import {announcementTemplates,validateTemplate,renderAnnouncement,queueAnnouncement} from './announcementState.js';

import {userError} from '../../services/chatPrompt.js';
export function buildAutomationConfig(s,c,box){
 box.addTextDisplayComponents(text(`### ⏰ Avisos e agendamentos\n> **Modelos** são os textos dos avisos enviados quando uma ação acontece. **Agendamentos** enviam um aviso no horário que você definir.\n\n**Avisos automáticos:** ${c.announcements.enabled?'ativos':'desativados'} · **Agendamentos:** ${c.scheduler.enabled?'ativos':'desativados'}\n**Canal de avisos:** ${c.publicationChannelId?`<#${c.publicationChannelId}>`:'não configurado'}\n\nCom os avisos ativos e salvos, iniciar a gincana envia o modelo de início; abrir inscrições ou missões envia o modelo correspondente. Salvar um modelo não publica nem inicia jogos.\nPara marcar um aviso com horário, use \`zero.gincana anuncios\` → Agendar. Use um horário do Discord ou um intervalo como \`30m\`. Jogos continuam sob controle da apresentação.`));
 box.addActionRowComponents(row(button(s,'schedulertoggle',c.scheduler.enabled?'Desativar agendamentos':'Ativar agendamentos'),button(s,'announcementtoggle',c.announcements.enabled?'Desativar avisos':'Ativar avisos')));
 box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'templatekind')).setPlaceholder('Escolher modelo de aviso').addOptions(Object.keys(announcementTemplates).map(key=>({label:announcementTemplates[key].title,value:key})))));
 box.addActionRowComponents(row(button(s,'templatepreview','Ver prévia',1).setDisabled(!s.templateKind),button(s,'templatetest','Publicar teste no canal',1).setDisabled(!s.templateKind),button(s,'templateedit','Editar modelo').setDisabled(!s.templateKind),button(s,'gincana','Voltar')));return box;
}
export async function handleAutomationConfig(i,s,build){const action=i.customId.split(':')[2];if(!['schedulertoggle','announcementtoggle','timezone','templatekind','templateedit','automationinput','templatepreview','templatetest'].includes(action))return false;
 if(action==='templatepreview'||action==='templatetest'){
  if(!Object.hasOwn(announcementTemplates,s.templateKind))throw userError('Escolha um modelo primeiro.');
  const e=getEvent(i.guildId),values={event:e?.name||'Gincana de exemplo',mission:'Desafio de exemplo',deadline:'Encerramento manual',detail:'Mensagem de demonstração',team:'Equipe de exemplo'};
  if(action==='templatepreview'){const preview=renderAnnouncement(s.templateKind,values,draftConfig(s));await i.reply({content:`**Prévia — ${preview.title}**\n${preview.description.slice(0,1600)}\n\nEsta prévia é privada. Salve as alterações para usar o texto nos avisos reais.`,flags:MessageFlags.Ephemeral,allowedMentions:{parse:[]}});return true;}
  if(Object.keys(s.configPatch||{}).length)throw userError('Clique em Salvar alterações antes de publicar o teste.');
  const c=readGincanaConfig(i.guildId);if(!e||!c.enabled||!c.publicationChannelId)throw userError('Ative a gincana e configure o canal de avisos em `zero.config automatica`.');
  if(e.emergency?.active||e.status==='paused'||['finished','archived'].includes(e.status))throw userError('Retome uma gincana editável para enviar o teste.');
  await i.deferReply({flags:MessageFlags.Ephemeral});const preview=renderAnnouncement(s.templateKind,values,c);
  const id=operation({actorId:i.user.id,operationId:`int:${i.id}:template-test`,type:'template-test'},()=>changeEvents(i.guildId,es=>{const target=es.find(v=>v.id===e.id);return queueAnnouncement(target,i.guildId,'custom',{detail:`[TESTE] ${preview.title}\n${preview.description}`},{...c,announcements:{...c.announcements,templates:{...c.announcements.templates,custom:{title:'Teste de modelo',body:'{detail}'}}}},{manual:true,test:true,actorId:i.user.id,key:`template-test:${i.id}`});}));
  await processOutbox(i.guildId,{announcement:item=>deliverAnnouncement(i.guild,item)},{limit:20});
  const task=getEvent(i.guildId)?.outbox.find(t=>t.announcementId===id&&t.type==='announcement');await i.editReply({content:task?.status==='done'?`Teste publicado em <#${c.publicationChannelId}>. Nenhuma DM foi enviada.`:'Teste enfileirado. Confira o canal e os logs se o envio continuar pendente.',allowedMentions:{parse:[]}});return true;
 }
 if(action==='timezone')throw userError('Esta opção foi removida. Use horários nativos do Discord no agendamento.');
 if(action==='templateedit'){if(action==='templateedit'&&!Object.hasOwn(announcementTemplates,s.templateKind))throw userError('Escolha um modelo.');const token=randomUUID().slice(0,12);s.automationForm={token,kind:action,key:s.templateKind,expires:Date.now()+600000};const c=draftConfig(s),values=[['title','Título público',(c.announcements.templates[s.templateKind]||announcementTemplates[s.templateKind]).title,100],['body','Texto público e variáveis',(c.announcements.templates[s.templateKind]||announcementTemplates[s.templateKind]).body,1500]],modal=new ModalBuilder().setCustomId(customId(s,'automationinput',token)).setTitle('Configurar automação');for(const [id,label,value,max]of values)modal.addLabelComponents(new LabelBuilder().setLabel(label).setTextInputComponent(new TextInputBuilder().setCustomId(id).setStyle(max>100?TextInputStyle.Paragraph:TextInputStyle.Short).setMaxLength(max).setRequired(true).setValue(value)));await i.showModal(modal);return true;}
 if(action==='automationinput'){const f=s.automationForm;if(!f||f.token!==i.customId.split(':')[3]||Date.now()>f.expires)throw userError('Formulário expirado.');s.automationForm=null;const c=draftConfig(s);if(f.kind==='timezone')throw userError('Esta opção foi removida. Reabra o painel; horários são exibidos pelo Discord.');{const value={title:i.fields.getTextInputValue('title').trim(),body:i.fields.getTextInputValue('body').trim()};if(!validateTemplate(value))throw userError('Modelo inválido: título até 100, texto até 1500 e somente variáveis permitidas.');stageConfig(s,{announcements:{...c.announcements,templates:{...c.announcements.templates,[f.key]:value}}});}await i.reply({content:'Alteração preparada. Volte ao painel e clique em Salvar alterações.',flags:MessageFlags.Ephemeral,allowedMentions:{parse:[]}});await s.message?.edit(build(s));return true;}
 const c=draftConfig(s);if(action==='schedulertoggle')stageConfig(s,{scheduler:{...c.scheduler,enabled:!c.scheduler.enabled}});if(action==='announcementtoggle')stageConfig(s,{announcements:{...c.announcements,enabled:!c.announcements.enabled}});if(action==='templatekind'){if(!Object.hasOwn(announcementTemplates,i.values[0]))throw userError('Modelo inválido.');s.templateKind=i.values[0];}await i.update(build(s));return true;
}
