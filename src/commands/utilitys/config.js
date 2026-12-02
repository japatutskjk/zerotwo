import {runDefaultSetup} from '../../modules/gincana/setupDefault.js';
import {usesFiveFlow,openFiveEntry} from '../../modules/gincana/gincanaFivePanels.js';
import {buildMediaConfig,handleMediaConfig} from '../../modules/gincana/panelMediaConfig.js';
import {buildPublicPanelConfig,handlePublicPanelConfig} from '../../modules/gincana/publicPanelConfig.js';
import {openSetupWizard,handleSetupInteraction} from '../../modules/gincana/setupWizard.js';
import {guidedError,commandUsage} from '../../modules/gincana/commandGuidance.js';
import {reportCommandError} from '../../services/errorReporter.js';
import {buildRecognitionConfig,handleRecognitionConfig} from '../../modules/gincana/recognitionConfig.js';
import {buildAutomationConfig,handleAutomationConfig} from '../../modules/gincana/automationConfig.js';
import { ChannelSelectMenuBuilder, ChannelType, RoleSelectMenuBuilder, StringSelectMenuBuilder, UserSelectMenuBuilder } from 'discord.js';
import {handleConfigRead,openConfigRead} from '../../modules/gincana/configReader.js';
import { isOwner,canConfigureGincana } from '../../services/guildConfig.js';
import { askInChat, userError } from '../../services/chatPrompt.js';
import { validateMember } from '../../services/gincanaService.js';
import { acceptedChannels } from '../../modules/gincana/access.js';
import { paginate } from '../../modules/gincana/rankingService.js';
import { draftConfig, stageConfig, discardConfig, commitConfig } from '../../modules/gincana/configDraft.js';
import { DELEGABLE } from '../../modules/gincana/capabilities.js';
import { button, ButtonStyle, decoratedContainer, footer, customId, getSession, MessageFlags, newSession, payload, privateError, row, text } from '../../services/panels.js';
const options = [{label:'Gincana',value:'gincana',description:'Competição, administradores e canais'}];
function nav(session) {return row(button(session,'gincana','↩️ Voltar'),button(session,'refresh','🔄 Atualizar'));}
export function buildConfigPanel(session) {
  const box=decoratedContainer(session,'## ⚙️ ZERO TWO • CONFIGURAÇÃO DA GINCANA');
  const c=draftConfig(session),page=session.section;
  if(!page) {
    box.addTextDisplayComponents(text('Escolha o comando para configurar. Somente os donos do bot e do servidor podem alterar estas opções.'));
    box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(session,'select')).setPlaceholder('Comandos configuráveis').addOptions(options)));
  } else if(page==='admins') {
    box.addTextDisplayComponents(text(`### 🛡️ Administradores\nCargo: ${c.adminRoleId?`<@&${c.adminRoleId}>`:'Não definido'}\nUsuário: ${c.adminUserId?`<@${c.adminUserId}>`:'Não definido'}\nAutoriza operação da gincana em qualquer canal, sem conceder permissão para alterar configurações. A consulta depende da política abaixo.`));
    box.addActionRowComponents(row(new RoleSelectMenuBuilder().setCustomId(customId(session,'roleselect')).setPlaceholder('Selecionar cargo administrador').setMaxValues(1)));
    box.addActionRowComponents(row(new UserSelectMenuBuilder().setCustomId(customId(session,'userselect')).setPlaceholder('Selecionar usuário administrador').setMaxValues(1)));
    box.addActionRowComponents(row(button(session,'role','Cargo por ID'),button(session,'user','Usuário por ID'),button(session,'removerole','Remover cargo'),button(session,'removeuser','Remover usuário'),button(session,'staffread',c.adminsVeemConfig?'Ocultar config da staff':'Permitir consulta da staff')));
    box.addActionRowComponents(nav(session));
  } else if(['channels','addchannels','removechannels','restrictconfirm'].includes(page)) {
    const entries=paginate(c.commandChannels.ids,session.page||0);session.page=entries.page;
    box.addTextDisplayComponents(text(`### 📍 Canais para comandos\n**Modo:** ${c.commandChannels.mode==='all'?'🌐 Todos':'🔒 Somente selecionados'}\n${entries.items.map(id=>`<#${id}> · \`${id}\``).join('\n')||'Nenhum canal selecionado.'}\nPágina ${entries.page+1}/${entries.pages} · ${entries.total} canal(is)\nThreads/posts herdam a autorização do canal pai. Administradores da gincana têm exceção.`));
    if(page==='restrictconfirm') {
      box.addTextDisplayComponents(text('⚠️ A lista está vazia. Restringir agora bloqueia todos os comandos de membros e líderes. Administradores continuam autorizados. Confirmar?'));
      box.addActionRowComponents(row(button(session,'confirmrestrict','✅ Restringir mesmo assim',ButtonStyle.Danger),button(session,'channels','❌ Cancelar')));
    } else {
      if(page==='addchannels')box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(customId(session,'channelsadd')).setPlaceholder('Adicionar até 25 canais por seleção').setChannelTypes(...acceptedChannels).setMinValues(1).setMaxValues(25)));
      if(page==='removechannels'&&entries.items.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(session,'channelsremove')).setPlaceholder('Remover canais salvos (inclusive apagados)').setMinValues(1).setMaxValues(entries.items.length).addOptions(entries.items.map(id=>({label:`Canal ${id}`,value:id})))));
      box.addActionRowComponents(row(button(session,'addchannels','➕ Adicionar canais',ButtonStyle.Success),button(session,'removechannels','➖ Remover canais').setDisabled(!c.commandChannels.ids.length)));
      box.addActionRowComponents(row(button(session,'all','🌐 Liberar todos'),button(session,'restrict','🔒 Restringir aos selecionados')));
      box.addActionRowComponents(row(button(session,'channelprev','◀️ Anterior').setDisabled(!entries.page),button(session,'channelnext','▶️ Próxima').setDisabled(entries.page===entries.pages-1),button(session,'gincana','↩️ Voltar')));
    }
  } else if(page==='recognition') {buildRecognitionConfig(session,c,box);
  } else if(page==='automation') {buildAutomationConfig(session,c,box);
  } else if(page==='fixedpanels') {buildPublicPanelConfig(session,c,box);
  } else if(page==='missions') {
    box.addTextDisplayComponents(text(`### 🎯 Missões e evidências\nCanal público de painéis/anúncios: ${c.missionChannelId?`<#${c.missionChannelId}>`:'Não configurado'}\nGabaritos, protocolos, avaliações e evidências ficam nos painéis privados. Upload: até dois arquivos de 8 MiB, arquivados no diretório de dados do bot. Líder/vice/representante precisam de capacidade explicitamente habilitada em Liderança.`));
    box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(customId(session,'missionchannel')).setPlaceholder('Canal para publicar missões').setChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement).setMaxValues(1)));box.addActionRowComponents(nav(session));
  } else if(page==='registration') {
    const r=c.registration;
    box.addTextDisplayComponents(text(`### 📝 Inscrições\nCanal: ${r.channelId?`<#${r.channelId}>`:'Não configurado'} · teto por edição: ${r.limit}\nFila: ${r.waitlistEnabled?'Ativa':'Desativada'} · grupos com consentimento e aprovação: ${r.groupsEnabled?'Ativos':'Desativados'}\nO limite da edição e as datas são configurados pela staff no painel de inscrições. Nenhuma abertura automática ou importação é executada ao salvar.`));
    box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(customId(session,'registrationchannel')).setPlaceholder('Canal do painel de inscrições').setChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement).setMaxValues(1)));
    box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(session,'registrationlimit')).setPlaceholder('Teto de vagas por edição').addOptions([10,20,50,100,200,500,1250].map(n=>({label:String(n),value:String(n)})))));
    box.addActionRowComponents(row(button(session,'registrationwait',r.waitlistEnabled?'Desativar fila':'Ativar fila'),button(session,'registrationgroups',r.groupsEnabled?'Desativar grupos':'Ativar grupos')));
    box.addActionRowComponents(nav(session));
  } else if(page==='rankinglive') {
    box.addTextDisplayComponents(text(`### 🏆 Ranking ao vivo\nCanal: ${c.rankingChannelId?`<#${c.rankingChannelId}>`:'Não configurado'}\nEspera para agrupar alterações: ${c.rankingDebounceMs/1000}s\nCongelar publicação durante pausa: ${c.rankingFreezeOnPause?'Sim':'Não'}\nAnúncios de virada: ${c.rankingAnnouncements?'Ativos (cooldown 10 min)':'Desativados'}\nDepois de salvar, a staff publica com zero.gincana ranking publicar. Mudança de canal de placar existente exige reparação e confirmação de ausência da mensagem anterior.`));
    box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(customId(session,'rankingchannel')).setPlaceholder('Canal do placar público').setChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement).setMaxValues(1)));
    box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(session,'rankingdelay')).setPlaceholder('Agrupar alterações por').addOptions([1000,2000,3000].map(n=>({label:`${n/1000} segundo(s)`,value:String(n)})))));
    box.addActionRowComponents(row(button(session,'rankingpause',c.rankingFreezeOnPause?'Não congelar ao pausar':'Congelar ao pausar'),button(session,'rankingannouncements',c.rankingAnnouncements?'Desativar viradas':'Ativar viradas')));
    box.addActionRowComponents(nav(session));
  } else if(page==='leadership') {
    const role=session.capabilityRole==='vice'?'vice':'leader',values=c[role+'Capabilities']||[];
    box.addTextDisplayComponents(text(`### 👑 Capacidades de liderança\nPerfil: **${role==='leader'?'Líder':'Vice'}** · extras desligados por padrão.\nSempre restritas à própria equipe e ao estado válido da missão. Pontos, membros, cargos, canais, configuração e encerramento nunca são delegados.\nVice não é promovido automaticamente. Substituição exige aprovação da staff. Entrega textual tem protocolo; não recebe anexos nem concede pontos automaticamente.`));
    box.addActionRowComponents(row(button(session,'capsleader','👑 Líder'),button(session,'capsvice','🎖️ Vice')));
    box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(session,'capabilities',role)).setPlaceholder('Selecionar capacidades deste perfil').setMinValues(0).setMaxValues(DELEGABLE.length).addOptions(DELEGABLE.map(value=>({label:({'submission.create':'Entregar texto privado','representative.assign':'Designar representante','replacement.request':'Solicitar substituição','team.notice':'Avisar canal da equipe','team.members.view':'Ver integrantes detalhados','team.stats.view':'Consultar estatísticas'})[value],value,default:values.includes(value)})))));
    box.addActionRowComponents(row(button(session,'representativesubmit',c.representativeSubmissions?'Desativar entregas por representante':'Permitir entregas por representante')));
    box.addActionRowComponents(nav(session));
  } else if(page==='teamresources') {
    const p=c.teamProvisioning;
    box.addTextDisplayComponents(text(`### 🏗️ Recursos das equipes\n**Criação automática:** ${p.enabled?'Ativa':'Suspensa'}\n**Categoria:** ${p.categoryId?`<#${p.categoryId}>`:'Raiz do servidor (canal privado)'}\n**Staff adicional:** ${p.staffRoleIds.map(id=>`<@&${id}>`).join(', ')||'Nenhuma'}\nO cargo/usuário administrador configurado e dono do servidor também têm acesso. Bot precisa Gerenciar cargos/canais e cargo acima dos das equipes.\nExcluir equipe arquiva os acessos e preserva canal/mensagens. Alterações manuais são diagnosticadas; Reparar exige confirmação. Administrator global continua vendo canais.`));
    box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(customId(session,'teamcategory')).setPlaceholder('Categoria para novos canais privados').setChannelTypes(ChannelType.GuildCategory).setMaxValues(1)));
    box.addActionRowComponents(row(new RoleSelectMenuBuilder().setCustomId(customId(session,'teamstaff')).setPlaceholder('Substituir cargos adicionais da staff').setMinValues(1).setMaxValues(10)));
    box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(session,'teamcapacity')).setPlaceholder(`Limite atual: ${c.maxMembersPerTeam} integrantes`).addOptions([10,20,25,50].map(n=>({label:`${n} integrantes`,value:String(n)})))));
    box.addActionRowComponents(row(button(session,'teamtoggle',p.enabled?'Suspender criação':'Ativar criação'),button(session,'teamroot','Usar raiz'),button(session,'teamclearstaff','Limpar staff adicional'),button(session,'teamnames',p.channelPrefix?'Usar nomes sem emoji':'Usar prefixo 🏠・')));
    box.addActionRowComponents(nav(session));
  } else if(page==='mediavisual') {buildMediaConfig(session,c,box);
  } else if(page==='publications') {
    box.addTextDisplayComponents(text(`### 📣 Publicações e logs\nAnúncios: ${c.publicationChannelId?`<#${c.publicationChannelId}>`:'Não configurado'}\nAuditoria: ${c.auditChannelId?`<#${c.auditChannelId}>`:'Não configurado'}\nErros (privado): ${c.errorChannelId?`<#${c.errorChannelId}>`:'Não configurado'}\n> **Sistema:** alterações, pontos e operações. **Erros:** falhas técnicas com explicação em português; o dono também recebe no privado.\nIndependentes dos canais permitidos para comandos. Se indisponíveis, os dados continuam salvos e o bot avisa a falha.`));
    for(const [action,label] of [['publishselect','Canal de anúncios'],['auditselect','Logs do sistema (operações)'],['errorselect','Logs de erros (privado)']])box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(customId(session,action)).setPlaceholder(label).setChannelTypes(...(action==='errorselect'?[ChannelType.GuildText]:[ChannelType.GuildText,ChannelType.GuildAnnouncement])).setMaxValues(1)));
    box.addActionRowComponents(row(button(session,'mediavisual','Visual dos avisos'),button(session,'clearpublish','Limpar anúncios'),button(session,'clearaudit','Limpar auditoria'),button(session,'clearerrors','Limpar erros')));
    box.addActionRowComponents(nav(session));
  } else {
    box.addTextDisplayComponents(text(`**Gincana ${c.enabled?'ativa':'desativada'}**\nEscolha o assunto que deseja configurar. Revise e salve as alterações ao terminar.`));
    const sections=[['admins','Administradores'],['channels','Canais de comandos'],['publications','Avisos e logs'],['fixedpanels','Painéis fixos'],['teamresources','Recursos das equipes'],['leadership','Líder e vice'],['recognition','Hall da fama e privacidade'],['rankinglive','Ranking'],['registration','Inscrições'],['automation','Agendamentos']];
    box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(session,'section')).setPlaceholder('O que você quer configurar?').addOptions(sections.map(([value,label])=>({value,label,description:'Abrir as opções de '+label.toLowerCase()})))));
    box.addActionRowComponents(row(button(session,'admins','Administradores'),button(session,'automatic','Assistente automático'),button(session,c.enabled?'disable':'enable',c.enabled?'Desativar gincana':'Ativar gincana',c.enabled?ButtonStyle.Danger:ButtonStyle.Success)));

  }
  const dirty=Object.keys(session.configPatch||{}).length>0;
  if(session.configNotice)box.addTextDisplayComponents(text(session.configNotice));
  if(page||dirty)box.addActionRowComponents(row(button(session,'save','💾 Salvar alterações',ButtonStyle.Success).setDisabled(!dirty),button(session,'discard','↩️ Descartar').setDisabled(!dirty)));
  return payload(footer(box,session));
}
async function roleValue(i,id){const role=await i.guild.roles.fetch(id).catch(()=>null);if(!role||role.id===i.guildId||role.managed)throw userError('Escolha um cargo válido, diferente de @everyone e cargos de integração.');return role.id;}
export async function handleConfigInteraction(i) {
  if(await handleSetupInteraction(i,openConfigSection))return true;
  if(await handleConfigRead(i))return true;
  if((!i.isMessageComponent?.()&&!i.isModalSubmit?.())||!i.customId.startsWith('config:'))return false;
  try {
    const s=getSession(i,'config');if(!await canConfigureGincana(i.guild,i.user.id))throw userError('Somente o dono do bot ou do servidor pode configurar.');
    let a=i.customId.split(':')[2];if(a==='section'){const selected=i.values?.[0];if(!['admins','channels','publications','fixedpanels','teamresources','leadership','recognition','rankinglive','registration','missions','automation'].includes(selected))throw userError('Seção inválida.');a=selected;}if(a==='automatic'){await i.deferReply({flags:MessageFlags.Ephemeral});await openSetupWizard({guild:i.guild,guildId:i.guildId,channel:i.channel,channelId:i.channelId,author:i.user});await i.editReply({content:'Assistente aberto no canal. Siga as etapas e confirme cada alteração.'});return true;}if(await handleMediaConfig(i,s,buildConfigPanel))return true;if(await handleRecognitionConfig(i,s,buildConfigPanel)||await handleAutomationConfig(i,s,buildConfigPanel))return true;
    if(await handlePublicPanelConfig(i,s)){if(['fixedhubchannel','gamepublicchannel'].includes(a))await i.editReply(buildConfigPanel(s));return true;}
    if(a==='save') {
      await i.deferUpdate();await commitConfig(s,i);await i.editReply(buildConfigPanel(s));return true;
    }
    if(a==='discard') {
      discardConfig(s);await i.update(buildConfigPanel(s));return true;
    }
    if(a==='role'||a==='user') {
      await askInChat(i,a==='role'?'Mencione o cargo ou envie seu ID.':'Mencione a pessoa ou envie seu ID.',async input=>{
        if(!isOwner(i.guild,i.user.id))throw userError('Autorização revogada.');
        const id=/^(?:<@&?|<@!)?(\d{17,20})>?$/.exec(input)?.[1];if(!id)throw userError('ID inválido.');
        const value=a==='role'?await roleValue(i,id):await validateMember(i.guild,id);
        stageConfig(s,a==='role'?{adminRoleId:value}:{adminUserId:value});await s.message.edit(buildConfigPanel(s));return 'Seleção preparada. Clique em Salvar alterações no painel para aplicar.';
      });return true;
    }
    if(a==='select')s.section=i.values[0];
    else if(a==='home')s.section=null;
    else if(['gincana','admins','channels','publications','teamresources','leadership','rankinglive','registration','missions','automation','recognition','addchannels','removechannels','mediavisual','fixedpanels'].includes(a))s.section=a;
    else if(a==='missionchannel'){await i.deferUpdate();const ch=await i.guild.channels.fetch(i.values[0]);if(!ch||ch.guildId!==i.guildId||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw userError('Canal de missões inválido.');stageConfig(s,{missionChannelId:ch.id});}
    else if(a==='rankingchannel'){await i.deferUpdate();const ch=await i.guild.channels.fetch(i.values[0]);if(!ch||ch.guildId!==i.guildId||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw userError('Canal do ranking inválido.');stageConfig(s,{rankingChannelId:ch.id});}
    else if(a==='rankingdelay'){const n=Number(i.values[0]);if(![1000,2000,3000].includes(n))throw userError('Espera inválida.');stageConfig(s,{rankingDebounceMs:n});}
    else if(a==='rankingpause')stageConfig(s,{rankingFreezeOnPause:!draftConfig(s).rankingFreezeOnPause});
    else if(['registrationchannel','registrationlimit','registrationwait','registrationgroups'].includes(a)){const r=draftConfig(s).registration,patch=a==='registrationchannel'?{channelId:i.values[0]}:a==='registrationlimit'?{limit:Number(i.values[0])}:a==='registrationwait'?{waitlistEnabled:!r.waitlistEnabled}:{groupsEnabled:!r.groupsEnabled};stageConfig(s,{registration:{...r,...patch}});}
    else if(a==='rankingannouncements')stageConfig(s,{rankingAnnouncements:!draftConfig(s).rankingAnnouncements});
    else if(a==='capsleader'||a==='capsvice'){s.capabilityRole=a==='capsvice'?'vice':'leader';s.section='leadership';}
    else if(a==='capabilities'){const role=s.capabilityRole==='vice'?'vice':'leader';if(i.customId.split(':')[3]!==role)throw userError('O perfil mudou. Use o seletor atual.');if(i.values.some(v=>!DELEGABLE.includes(v)))throw userError('Capacidade não delegável.');stageConfig(s,{[role+'Capabilities']:[...new Set(i.values)]});}
    else if(a==='representativesubmit')stageConfig(s,{representativeSubmissions:!draftConfig(s).representativeSubmissions});
    else if(a==='teamcategory'){await i.deferUpdate();const ch=await i.guild.channels.fetch(i.values[0]);if(ch?.type!==ChannelType.GuildCategory||ch.guildId!==i.guildId)throw userError('Categoria inválida.');stageConfig(s,{teamProvisioning:{...draftConfig(s).teamProvisioning,categoryId:ch.id}});}
    else if(a==='teamstaff'){await i.deferUpdate();const ids=[];for(const id of i.values)ids.push(await roleValue(i,id));stageConfig(s,{teamProvisioning:{...draftConfig(s).teamProvisioning,staffRoleIds:[...new Set(ids)]}});}
    else if(a==='teamcapacity'){const n=Number(i.values[0]);if(![10,20,25,50].includes(n))throw userError('Limite inválido.');stageConfig(s,{maxMembersPerTeam:n});}
    else if(a==='teamnames'){const p=draftConfig(s).teamProvisioning;stageConfig(s,{teamProvisioning:{...p,channelPrefix:p.channelPrefix?'':'🏠・'}});}
    else if(['teamtoggle','teamroot','teamclearstaff'].includes(a)){const p=draftConfig(s).teamProvisioning;stageConfig(s,{teamProvisioning:{...p,...(a==='teamtoggle'?{enabled:!p.enabled}:a==='teamroot'?{categoryId:null}:{staffRoleIds:[]})}});}
    else if(a==='staffread')stageConfig(s,{adminsVeemConfig:!draftConfig(s).adminsVeemConfig});
    else if(a==='enable'||a==='disable')stageConfig(s,{enabled:a==='enable'});
    else if(a==='roleselect'||a==='userselect') {
      await i.deferUpdate();const value=a==='roleselect'?await roleValue(i,i.values[0]):await validateMember(i.guild,i.values[0]);stageConfig(s,a==='roleselect'?{adminRoleId:value}:{adminUserId:value});
    } else if(a==='removerole'||a==='removeuser'||a==='clear')stageConfig(s,a==='clear'?{adminRoleId:null,adminUserId:null}:a==='removerole'?{adminRoleId:null}:{adminUserId:null});
    else if(a==='channelsadd') {
      await i.deferUpdate();const ids=[...new Set(i.values)];
      for(const id of ids){const ch=await i.guild.channels.fetch(id).catch(()=>null);if(!ch||ch.guildId!==i.guildId||!acceptedChannels.includes(ch.type))throw userError('Um canal selecionado não existe mais ou não é aceito.');}
      const latest=draftConfig(s);stageConfig(s,{commandChannels:{...latest.commandChannels,ids:[...new Set([...latest.commandChannels.ids,...ids])]}});s.section='channels';
    } else if(a==='channelsremove') {const c=draftConfig(s);const ids=c.commandChannels.ids.filter(id=>!i.values.includes(id));stageConfig(s,{commandChannels:{...c.commandChannels,ids}});s.section=c.commandChannels.mode==='selected'&&!ids.length?'restrictconfirm':'channels';}
    else if(a==='all') {const c=draftConfig(s);stageConfig(s,{commandChannels:{...c.commandChannels,mode:'all'}});s.section='channels';}
    else if(a==='restrict'||a==='confirmrestrict') {const c=draftConfig(s);if(!c.commandChannels.ids.length&&a!=='confirmrestrict')s.section='restrictconfirm';else {s.emptyPolicyConfirmed=a==='confirmrestrict';stageConfig(s,{commandChannels:{...c.commandChannels,mode:'selected'}});s.section='channels';}}
    else if(a==='channelprev'||a==='channelnext')s.page=Math.max(0,(s.page||0)+(a==='channelnext'?1:-1));
    else if(a==='publishselect'||a==='auditselect'||a==='errorselect') {await i.deferUpdate();const ch=await i.guild.channels.fetch(i.values[0]).catch(()=>null);if(!ch||ch.guildId!==i.guildId||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw userError('Canal inválido.');stageConfig(s,a==='publishselect'?{publicationChannelId:ch.id}:a==='errorselect'?{errorChannelId:ch.id}:{auditChannelId:ch.id});}
    else if(a==='clearpublish'||a==='clearaudit'||a==='clearerrors')stageConfig(s,a==='clearpublish'?{publicationChannelId:null}:a==='clearerrors'?{errorChannelId:null}:{auditChannelId:null});
    if(i.deferred)await i.editReply(buildConfigPanel(s));else await i.update(buildConfigPanel(s));
  } catch(error){await privateError(i,error);}return true;
}
export async function openConfigSection(i,section){if(!isOwner(i.guild,i.user.id))throw userError('Somente donos podem configurar.');const s=newSession('config',{guild:i.guild,guildId:i.guildId,channel:i.channel,channelId:i.channelId,author:i.user},{section,private:true});await i.editReply({...buildConfigPanel(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return s;}
export default {name:'config',async execute(message,args=[]) {
  const setupArgs=args.map(v=>v.toLowerCase());if(setupArgs[0]==='gincana')setupArgs.shift();
  if(setupArgs[0]==='automatica'&&(setupArgs.length===1||setupArgs.length===2&&setupArgs[1]==='padrao')){try{
   if(setupArgs[1]==='padrao')return await runDefaultSetup(message);
   return await openSetupWizard(message);
  }catch(error){void reportCommandError(error,message,{command:'config'});return message.reply({content:guidedError(error,message,{command:'config'}),allowedMentions:{parse:[],repliedUser:false}});}}

  if(!isOwner(message.guild,message.author.id)){try{return await openConfigRead(message);}catch(error){void reportCommandError(error,message,{command:'config'});return message.reply({content:'Somente o dono do bot ou do servidor pode configurar. A consulta privada exige staff autorizada e política habilitada.',allowedMentions:{parse:[],repliedUser:false}});}}
  if(args.length>1||(args[0]&&args[0].toLowerCase()!=='gincana'))return message.reply({content:commandUsage('config'),allowedMentions:{parse:[],repliedUser:false}});
  const s=newSession('config',message,{section:args[0]?.toLowerCase()});s.message=await message.channel.send({...buildConfigPanel(s),flags:MessageFlags.IsComponentsV2});
}};
