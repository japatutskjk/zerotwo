import {openFiveGincana,createFiveTeams,fiveMode} from './gincanaFiveService.js';
import {flushFive,validateFiveResources} from './gincanaFiveDelivery.js';
import {stateLabel,kindLabel,dateLabel} from './presentation.js';
import {randomUUID} from 'node:crypto';
import {ChannelSelectMenuBuilder,StringSelectMenuBuilder,RoleSelectMenuBuilder,UserSelectMenuBuilder,ChannelType,EmbedBuilder,escapeMarkdown} from 'discord.js';
import {newSession,getSession,decoratedContainer,footer,payload,text,row,button,MessageFlags,ButtonStyle,privateError} from '../../services/panels.js';
import {askInChat,userError} from '../../services/chatPrompt.js';
import {readGincanaConfig,ensureGuildDefaults,isOwner} from '../../services/guildConfig.js';
import {getEvent,activateEvent,cleanName} from '../../services/gincanaService.js';
import {readEvents} from '../../services/gincanaStore.js';
import {createEvent} from './eventService.js';
import {createTeam} from './teamService.js';
import {flushTeams,provisioningSummary,diagnoseTeam} from './provisioningService.js';
import {stageConfig,commitConfig} from './configDraft.js';
import {operation} from './operationContext.js';
import {setupResources,configuredResource,setupSignature,requireSetupOwner,ensureSetupState,createSetupInfrastructure,validateSetupChannel,bindSetupResource,setupPreflight,planPrivateReplacements} from './setupInfrastructure.js';
const steps={start:'1. Ativação',admins:'2. Administradores',channels:'3. Canais e categorias',teams:'4. Edição e equipes',policies:'5. Políticas e automação',review:'6. Revisão final'};
const sections=new Set(['gincana','admins','registration','leadership','automation','recognition','rankinglive','teamresources']);
const busy=new Set(),short=value=>escapeMarkdown(String(value||'')).slice(0,180);
const sessionFrom=(source,extra={})=>newSession('setup',{guild:source.guild,guildId:source.guildId,channel:source.channel,channelId:source.channelId||source.channel?.id,author:source.author||source.user},{step:'start',resourceKey:'commands',eventPage:0,...extra});
async function savePatch(i,patch){const temporary={guildId:i.guildId};stageConfig(temporary,patch);await commitConfig(temporary,i);}
const context=i=>({actorId:i.user.id,operationId:`int:${i.id}`,type:'automatic-setup'});
export function buildSetupPanel(s){
 const c=readGincanaConfig(s.guildId),event=getEvent(s.guildId),box=decoratedContainer(s,'## 🧭 Configuração automática',`Somente este servidor · ${short(steps[s.step]||steps.start)}`);
 if(s.notice)box.addTextDisplayComponents(text(short(s.notice)));
 if(s.pending){box.addTextDisplayComponents(text(s.pending.summary.slice(0,2600)));box.addActionRowComponents(row(button(s,'confirm','Confirmar e salvar',ButtonStyle.Success),button(s,'cancel','Cancelar')));return {...payload(footer(box,s)),flags:MessageFlags.IsComponentsV2};}
 box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`setup:${s.id}:step:`).setPlaceholder('Etapa do assistente').addOptions(Object.entries(steps).map(([value,label])=>({value,label,default:value===s.step})))));
 if(!c.enabled||s.step==='start'){
  box.addTextDisplayComponents(text(c.enabled?'✅ Gincana ativada neste servidor. Continue com os administradores e a estrutura.':'Para começar, primeiramente ative o sistema de gincana. Isso não cria canais, cargos, equipes, tarefas ou eventos. Os padrões são salvos apenas nesta guilda.'));
  box.addActionRowComponents(row(...(!c.enabled?[button(s,'enable','Ativar gincana',ButtonStyle.Success)]:[button(s,'admins','Configurações iniciais',ButtonStyle.Primary)])));
 }else if(s.step==='admins'){
  box.addTextDisplayComponents(text(`Donos do bot e do servidor já administram a gincana. Opcionalmente escolha cargo/usuário operacional. Administradores configurados também podem gerenciar as configurações.\nCargo: ${c.adminRoleId?`<@&${c.adminRoleId}>`:'somente donos'} · usuário: ${c.adminUserId?`<@${c.adminUserId}>`:'não definido'}\nSem staff adicional? Use Somente donos e continue.`));
  box.addActionRowComponents(row(new RoleSelectMenuBuilder().setCustomId(`setup:${s.id}:adminrole:`).setPlaceholder('Cargo administrador (opcional)').setMinValues(0).setMaxValues(1)));
  box.addActionRowComponents(row(new UserSelectMenuBuilder().setCustomId(`setup:${s.id}:adminuser:`).setPlaceholder('Usuário administrador (opcional)').setMinValues(0).setMaxValues(1)));
  box.addActionRowComponents(row(button(s,'owners','Usar somente donos'),button(s,'channels','Continuar: canais')));
 }else if(s.step==='channels'){
  box.addTextDisplayComponents(text(setupResources.map(v=>`${configuredResource(c,v.key)?'✅':'⬜'} ${v.name} → ${configuredResource(c,v.key)?`<#${configuredResource(c,v.key)}>`:'falta configurar'}${c.setup?.resources?.[v.key]?.phase==='creating'?' · criação incerta, retomar/validar':c.setup?.resources?.[v.key]?.id&&c.setup.resources[v.key].id!==configuredResource(c,v.key)?' · recurso criado '+c.setup.resources[v.key].id+' preservado para revisão':''}`).join('\n')+`\nLogs e categoria das equipes são privados. Os demais canais são de leitura; comandos permite conversar. Novas equipes: ${c.teamProvisioning.channelPrefix||''}base-número-nome (ajuste em Configuração completa → Recursos das equipes). Criar usa somente vínculos ausentes e não escolhe canal pelo nome.`));
  box.addActionRowComponents(row(button(s,'autochannels','Criar faltantes / validar',ButtonStyle.Primary),button(s,'teams','Continuar: equipes')));
  box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`setup:${s.id}:resource:`).setPlaceholder('Qual recurso deseja vincular?').addOptions(setupResources.map(v=>({label:v.name,value:v.key,default:v.key===s.resourceKey})))));
  const definition=setupResources.find(v=>v.key===s.resourceKey)||setupResources[2];
  box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(`setup:${s.id}:channel:`).setPlaceholder(`Selecionar ${definition.name}`).setChannelTypes(definition.type).setMaxValues(1)));
  box.addActionRowComponents(row(button(s,'channelid','Enviar ID no chat')));
 }else if(s.step==='teams'){
  box.addTextDisplayComponents(text(event?`**Edição:** ${short(event.name)} · ${stateLabel(event.status)}\nEquipes: ${event.teams.length}/5\n${event.teams.slice(0,10).map(t=>`#${t.number} ${short(t.name)} · ${provisioningSummary(t)}`).join('\n')||'Nenhuma equipe. Crie a primeira abaixo.'}\nCriar equipe usa o provisionamento existente: cargo zero e canal privado. Não inscreve pessoas nem inicia competição.`:'Falta uma edição. Clique em Criar edição e envie o nome no chat. Depois crie as equipes; nomes e números são exclusivos desta edição.'));
  box.addActionRowComponents(row(button(s,'newevent','Abrir gincana'),button(s,'newteam','Criar equipe').setDisabled(!event||['finished','archived'].includes(event.status)),button(s,'policies','Continuar: políticas')));
  const all=readEvents(s.guildId),pages=Math.max(1,Math.ceil(all.length/10));s.eventPage=Math.min(s.eventPage||0,pages-1);if(all.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`setup:${s.id}:event:`).setPlaceholder('Selecionar edição existente').addOptions(all.slice(s.eventPage*10,s.eventPage*10+10).map(e=>({label:`${e.name} · ${stateLabel(e.status)}`.slice(0,100),value:e.id})))));
  if(pages>1)box.addActionRowComponents(row(button(s,'eventprev','Edições anteriores').setDisabled(!s.eventPage),button(s,'eventnext','Próximas edições').setDisabled(s.eventPage===pages-1)));
 }else if(s.step==='policies'){
  box.addTextDisplayComponents(text(`Padrões atuais: ${c.maxMembersPerTeam} integrantes/equipe; inscrições ${c.registration.limit}, fila ${c.registration.waitlistEnabled?'ativa':'desativada'}, grupos ${c.registration.groupsEnabled?'ativos':'desativados'}; placar ${c.rankingDebounceMs/1000}s.\nAgendamentos: ${c.scheduler.enabled?'habilitado':'desativado'} · anúncios: ${c.announcements.enabled?'habilitados':'desativados'} · CSV: ${c.recognition.exportRetentionDays} dias.\nAbra as seções abaixo para escolher e Salvar. Os painéis são privados. Depois volte e atualize o assistente. Os avisos seguem as ações da gincana. Jogos começam quando a apresentação abrir.`));
  box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`setup:${s.id}:policysection:`).setPlaceholder('Ajustar uma política (opcional)').addOptions([['registration','Inscrições'],['leadership','Líder e vice'],['automation','Avisos e agendamentos'],['recognition','Hall da fama'],['rankinglive','Ranking']].map(([value,label])=>({value,label})))));
  box.addActionRowComponents(row(button(s,'review','Próximo: revisão final',ButtonStyle.Primary)));
 }else{
  const missing=setupResources.filter(v=>!configuredResource(c,v.key));box.addTextDisplayComponents(text(`Gincana: ${c.enabled?'ativa':'desativada'}\nVínculos ausentes: ${missing.map(v=>v.name).join(', ')||'nenhum'}\nEdição: ${event?short(event.name):'falta criar'} · equipes: ${event?.teams.length||0}\nCapacidade atual: ${(event?.teams.length||0)*c.maxMembersPerTeam} vagas nas equipes; teto de inscrições ${c.registration.limit}. Crie outras equipes ou ajuste o teto antes de distribuir, se necessário.\n${c.setup?.completedAt?'Última revisão salva: '+c.setup.completedAt+' (pode exigir nova validação).':''}\nValidar confere canais, permissões e recursos das equipes antes de concluir a configuração base. Não prova o Portal/intents ou a experiência no Discord.\nDepois: zero.gincana inscricoes → abrir/publicar; zero.gincana missao criar; zero.gincana minijogo criar; zero.gincana iniciar após preparar. Entregas usam os botões privados das missões.`));
  box.addActionRowComponents(row(button(s,'validate','Validar e concluir',ButtonStyle.Success),button(s,'channels','Canais'),button(s,'teams','Equipes')));
 }
 box.addActionRowComponents(row(button(s,'refresh','Atualizar'),button(s,'openconfig','Configuração completa',ButtonStyle.Secondary,'gincana')));
 return {...payload(footer(box,s)),flags:MessageFlags.IsComponentsV2};
}
export async function openSetupWizard(message){await requireSetupOwner(message.guild,message.author.id);ensureGuildDefaults(message.guildId);ensureSetupState(message.guild,message.author.id);const c=readGincanaConfig(message.guildId),s=sessionFrom(message,{step:c.enabled?'admins':'start'});s.message=await message.channel.send(buildSetupPanel(s));return s;}
async function prepareChannel(i,s,id){const key=s.resourceKey,expected=configuredResource(readGincanaConfig(i.guildId),key);await validateSetupChannel(i.guild,key,id);await requireSetupOwner(i.guild,i.user.id);s.pending={kind:'bind',key,id,expected,summary:`Vincular ${setupResources.find(v=>v.key===key).name} ao canal/categoria ${id}?\nVínculo atual: ${expected||'nenhum'}. Nenhum recurso será apagado. Publicações antigas não mudam de mensagem automaticamente; pode ser necessário reparar pelo comando correspondente.`};}
async function collect(i,s,kind){await askInChat(i,kind==='channelid'?'Envie o ID do canal/categoria selecionado.':'Envie o nome '+(kind==='newevent'?'da edição (até 80 caracteres).':'de cada equipe separado por vírgula (até 60 caracteres por nome). Informe também o limite por equipe após |. Exemplo: Azul, Laranja | 10.'),async value=>{const currentConfig=await requireSetupOwner(i.guild,i.user.id);if(kind!=='channelid'&&!currentConfig.enabled)throw userError('A gincana foi desativada. Ative para criar edição/equipe.');if(s.expires<Date.now())throw userError('Assistente expirado. Use `zero.config automatica`.');if(kind==='channelid'){await prepareChannel(i,s,value.replace(/^<#(\d+)>$/,'$1'));}else if(kind==='newteam'){
    const event=getEvent(i.guildId);
    if(!event||['finished','archived'].includes(event.status))throw userError('Falta uma edição editável. Use Criar edição no assistente.');
    const [list, rawLimit, ...extra] = value.split('|');
    const limit = Number(rawLimit?.trim() ?? currentConfig.maxMembersPerTeam);
    if(extra.length || !Number.isInteger(limit) || limit<1 || limit>50)throw userError('Use Azul, Verde | 10 com um limite de 1 a 50 membros.');
    const names=list.split(',').map(part=>cleanName(part));
    if(names.some(name=>!name||name.length>60||/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)))throw userError('Envie um nome de 1 a 60 caracteres entre cada vírgula.');
    if(names.length+event.teams.length>(fiveMode(event)?5:25))throw userError('A lista ultrapassa o número de vagas de equipe desta edição.');
    const key=name=>(fiveMode(event)?name.replace(/^equipe\s+/i,''):name).normalize('NFKC').toLocaleLowerCase('pt-BR');
    const keys=[...event.teams.map(t=>key(t.name)),...names.map(key)];
    if(new Set(keys).size!==keys.length)throw userError('Cada equipe precisa de um nome diferente das equipes já criadas.');
    s.pending={kind,names,limit,expectedEventId:event.id,summary:'Criar '+names.length+' equipe(s) com '+limit+' vagas cada e canal privado?\n'+names.map(name=>'• '+short(name)).join('\n')};
  }else{const name=cleanName(value);if(!name||name.length>(kind==='newevent'?80:60)||/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name))throw userError('Nome inválido ou muito longo. Use um nome em uma linha.');const current=getEvent(i.guildId);if(kind==='newteam'&&(!current||['finished','archived'].includes(current.status)))throw userError('Falta uma edição editável. Use Criar edição no assistente.');s.pending={kind,name,expectedEventId:current?.id||null,summary:`Criar ${kind==='newevent'?'edição em preparação':'equipe com cargo e canal privados'} **${short(name)}** neste servidor? Nenhum ponto ou evento competitivo será iniciado.`};}await s.message?.edit(buildSetupPanel(s));return 'Prévia pronta no assistente. Clique em Confirmar e salvar para aplicar.';});}
export async function handleSetupInteraction(i,openConfigSection){
 if((!i.isMessageComponent?.()&&!i.isModalSubmit?.())||!i.customId?.startsWith('setup:'))return false;
 let s,locked=false;
 try{s=getSession(i,'setup');if(busy.has(s.id))throw userError('Este assistente já está processando uma ação. Aguarde.');busy.add(s.id);locked=true;const action=i.customId.split(':')[2],target=i.customId.split(':')[3];if(i.user.bot||!isOwner(i.guild,i.user.id))throw userError('Somente donos podem usar o assistente. Use zero.config automatica com uma conta autorizada.');
  if(['channelid','newevent','newteam'].includes(action)){if(action!=='channelid'&&!readGincanaConfig(i.guildId).enabled)throw userError('Primeiramente ative a gincana no assistente.');await collect(i,s,action);return true;}
  if(action==='openconfig'||action==='policysection'){const selected=action==='policysection'?i.values?.[0]:target;if(!sections.has(selected))throw userError('Seção inválida.');await i.deferReply({flags:MessageFlags.Ephemeral});await requireSetupOwner(i.guild,i.user.id);await openConfigSection(i,selected);return true;}
  await i.deferUpdate();let c=await requireSetupOwner(i.guild,i.user.id);
  if(action==='step'){if(!Object.hasOwn(steps,i.values?.[0]))throw userError('Etapa inválida.');s.step=i.values[0];s.pending=null;}
  else if(Object.hasOwn(steps,action))s.step=action;
  else if(action==='refresh')s.notice='Valores atuais deste servidor carregados.';
  else if(action==='cancel')s.pending=null;
  else if(action==='resource'){if(!setupResources.some(v=>v.key===i.values?.[0]))throw userError('Recurso inválido.');s.resourceKey=i.values[0];}
  else if(action==='channel')await prepareChannel(i,s,i.values[0]);
  else if(action==='enable')s.pending={kind:'patch',patch:{enabled:true},next:'admins',summary:'Ativar a gincana somente neste servidor? Ainda não serão criados recursos, missões ou tarefas.'};
  else if(action==='owners')s.pending={kind:'patch',patch:{adminRoleId:null,adminUserId:null},next:'channels',summary:'Usar somente os donos como administradores operacionais? Isso remove os vínculos opcionais de usuário/cargo, sem remover cargos do Discord.'};
  else if(action==='adminrole'||action==='adminuser'){const key=action==='adminrole'?'adminRoleId':'adminUserId';s.pending={kind:'patch',patch:{[key]:i.values[0]||null},next:'channels',summary:`Salvar ${key==='adminRoleId'?'cargo':'usuário'} administrador ${i.values[0]||'não definido'}? Donos e administradores configurados podem continuar a configuração.`};}
  else if(action==='autochannels'){if(!c.enabled)throw userError('Primeiramente ative a gincana.');const signature=setupSignature(c),replacePrivate=await planPrivateReplacements(i.guild);if(setupSignature(await requireSetupOwner(i.guild,i.user.id))!==signature)throw userError('Configuração mudou durante a prévia. Atualize o assistente.');const missing=setupResources.filter(v=>!configuredResource(c,v.key));s.pending={kind:'infrastructure',signature,replacePrivate,summary:`Criar/validar a estrutura deste servidor?\n${missing.map(v=>`➕ ${v.name}${v.private?' (privado)':''}`).join('\n')||'Todos os vínculos existem; serão validados.'}\n${replacePrivate.map(v=>`⚠ Substituir vínculo de ${setupResources.find(d=>d.key===v.key).name} (ID ${v.id}) por um novo recurso privado. O recurso anterior e seus canais serão preservados, sem mover equipes existentes.`).join('\n')}\nSerão reutilizados IDs configurados válidos; nomes não são usados para adotar recursos. Não apaga nem altera canais existentes. O novo canal de comandos será selecionado para membros; staff mantém acesso em qualquer canal.`};}
  else if(action==='event'){const id=i.values[0],e=readEvents(i.guildId).find(v=>v.id===id);if(!e)throw userError('Edição não encontrada.');s.pending={kind:'selectevent',id,summary:`Selecionar **${short(e.name)}** como edição corrente? Painéis anteriores precisarão ser reabertos; dados e histórico serão preservados.`};}
  else if(action==='eventprev'||action==='eventnext')s.eventPage=Math.max(0,(s.eventPage||0)+(action==='eventnext'?1:-1));
  else if(action==='confirm'){
   const p=s.pending;if(!p)throw userError('Não há uma alteração para confirmar.');s.pending=null;
   if(p.kind==='patch'){for(const [key,value] of Object.entries(p.expected||{}))if(JSON.stringify(c[key])!==JSON.stringify(value))throw userError('A configuração mudou depois da prévia. Atualize e confirme novamente.');await savePatch(i,p.patch);if(p.next)s.step=p.next;s.notice='Configurações confirmadas e salvas nesta guilda.';}
   else if(p.kind==='bind'){await validateSetupChannel(i.guild,p.key,p.id);await requireSetupOwner(i.guild,i.user.id);bindSetupResource(i.guild,i.user.id,p.key,p.id,{expected:p.expected});s.notice='Vínculo salvo para este servidor.';}
   else if(p.kind==='infrastructure'){let done=0;await createSetupInfrastructure(i.guild,i.user.id,{expectedSignature:p.signature,replacePrivate:p.replacePrivate||[],onProgress:async v=>{s.notice=`${++done} recurso(s) criado(s)/reconciliado(s). Último: ${v.name}`;await i.editReply(buildSetupPanel(s));}});s.notice='Estrutura criada/validada e vínculos salvos. Continue com edição e equipes.';s.step='teams';}
   else if(['newevent','newteam'].includes(p.kind)){if(!readGincanaConfig(i.guildId).enabled)throw userError('Gincana desativada. Ative antes de criar edição/equipe.');if((getEvent(i.guildId)?.id||null)!==p.expectedEventId)throw userError('A edição corrente mudou. Prepare novamente a criação pelo assistente.');if(p.kind==='newevent'){openFiveGincana(i.guildId,p.name,{...context(i),admin:true,owner:true});s.notice='Edição criada em preparação. Agora crie as equipes.';}else{const names=p.names??[p.name];
     const ctx=context(i);
     const ids=fiveMode(getEvent(i.guildId))
       ?createFiveTeams(i.guildId,p.expectedEventId,names,{...ctx,admin:true,owner:true},p.limit)
       :names.map((name,index)=>operation({...ctx,operationId:ctx.operationId+':'+index},()=>createTeam(i.guildId,name,p.expectedEventId,p.limit)).teamId);
     await flushFive(i.guild);
     const teams=getEvent(i.guildId).teams.filter(team=>ids.includes(team.id));
     s.notice=teams.map(t=>'Equipe '+short(t.name)+' salva. '+provisioningSummary(t)).join('\n');}s.step='teams';}
   else if(p.kind==='selectevent'){operation(context(i),()=>activateEvent(i.guildId,p.id));s.step='teams';}
   else throw userError('Confirmação inválida.');
  }else if(action==='validate'){
   await setupPreflight(i.guild,i.user.id);c=readGincanaConfig(i.guildId);const validationSignature=setupSignature(c);for(const d of setupResources){const id=configuredResource(c,d.key);if(!id)throw userError(`Falta ${d.name}. Use Canais/categorias no assistente ou zero.config gincana para vincular.`);await validateSetupChannel(i.guild,d.key,id);}let e=getEvent(i.guildId);if(!e||['finished','archived'].includes(e.status))throw userError('Falta uma edição editável. Use Criar edição no assistente ou `zero.gincana abrir "Nome"`.');if(!e.teams.length)throw userError('Falta pelo menos uma equipe. Use Criar equipe no assistente ou `zero.gincana criar "Nome"`.');if(fiveMode(e)){if(e.teams.length!==5)throw userError('Crie as cinco equipes antes de concluir.');await validateFiveResources(i.guild,e.id);e=getEvent(i.guildId);}const eventStamp=JSON.stringify({id:e.id,status:e.status,teams:e.teams.map(t=>[t.id,t.roleId,t.textChannelId,t.provisionStatus])});for(const t of e.teams){const result=await diagnoseTeam(i.guild,e.id,t.id);if(result.issues.length||(!fiveMode(e)&&t.provisionStatus!=='ready'))throw userError(`Equipe #${t.number} ainda tem recursos pendentes. Staff: zero.gincana equipe #${t.number} sincronizar para diagnosticar e zero.gincana equipe #${t.number} reparar com confirmação.`);}await requireSetupOwner(i.guild,i.user.id);c=readGincanaConfig(i.guildId);const finalEvent=getEvent(i.guildId);if(setupSignature(c)!==validationSignature||JSON.stringify({id:finalEvent?.id,status:finalEvent?.status,teams:finalEvent?.teams.map(t=>[t.id,t.roleId,t.textChannelId,t.provisionStatus])})!==eventStamp)throw userError('Dados ou configuração mudaram durante a revisão. Atualize e valide novamente.');await savePatch(i,{setup:{...c.setup,completedAt:new Date().toISOString(),validatedBy:i.user.id}});s.notice='Configuração base validada e salva. Eventos, missões e jogos continuam exigindo início explícito.';
   await i.followUp({embeds:[new EmbedBuilder().setColor(0xe85d98).setTitle('✅ Configuração base concluída').setDescription('Configurações, canais e equipes deste servidor foram validados.\nUse `zero.gincana` e `zero.ajuda` para operar.\nConfira intents no Developer Portal e teste no desktop/celular. Nenhum calendário foi iniciado.')],allowedMentions:{parse:[]}});
  }else throw userError('Ação desconhecida. Reabra com `zero.config automatica`.');
  if(s.pending?.kind==='patch'&&!s.pending.expected)s.pending.expected=Object.fromEntries(Object.keys(s.pending.patch).map(key=>[key,structuredClone(c[key])]));
  await i.editReply(buildSetupPanel(s));
 }catch(error){await privateError(i,error);}finally{if(locked)busy.delete(s.id);}return true;
}
