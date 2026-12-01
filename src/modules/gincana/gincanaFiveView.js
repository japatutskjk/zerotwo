import {topPortraits} from './cardPortraits.js';
import {addCard} from './imageCard.js';
import {notificationStats} from './notificationService.js';
import {addPublicationGallery,withPublicationMedia} from './publicationMedia.js';
import {escapeMarkdown,StringSelectMenuBuilder,ChannelSelectMenuBuilder,UserSelectMenuBuilder,ChannelType} from 'discord.js';
import {getEvent,ownTeam} from '../../services/gincanaService.js';
import {readGincanaConfig,isOwner} from '../../services/guildConfig.js';
import {decoratedContainer,footer,text,row,button,payload,separator,ButtonStyle,customId} from '../../services/panels.js';
import {emoji,emojis} from '../../services/emojis.js';
import {FIVE_GAMES} from './gincanaFiveService.js';
import {displayRanking} from './rankingService.js';
import {gincanaProfile} from './profile.js';

const safe=(v,n=80)=>escapeMarkdown(String(v||'').slice(0,n));
const statuses={preparation:'Preparação',running:'Em andamento',paused:'Pausada',finished:'Encerrada',archived:'Encerrada'};
const states={pending:'Em análise',accepted:'Aceita',rejected:'Recusada',closed:'Vaga encerrada',cancelled:'Cancelada'};
const b=(s,a,label,style=ButtonStyle.Secondary,target='')=>button(s,a,label,style,target);
const menu=(s,a,title,options)=>row(new StringSelectMenuBuilder().setCustomId(customId(s,a)).setPlaceholder(title).addOptions(options));
const opt=(value,label,description,icon='friends')=>({value,label:label.slice(0,100),description:description.slice(0,100),emoji:emojis[icon]||emojis.friends});

export function buildFivePanel(s){
 const e=getEvent(s.guildId),c=readGincanaConfig(s.guildId),mine=ownTeam(e,s.ownerId),admin=s.admin===true,owner=isOwner(s.guild,s.ownerId),page=s.fivePage||'home';
 const titles={home:'Gincana',teams:'As cinco equipes',team:'Sua próxima equipe',signup:'Inscrições',mine:'Minha inscrição',requests:'Pedidos para a equipe',days:'Cinco dias de desafios',channels:'Canais da gincana',presenters:'Apresentadores',publications:'Pistas e avisos',notice:'Escrever aviso',confirm:'Revisar alteração',leadership:'Líder e vice',ranking:'Ranking'};
 const profile=s.profile||gincanaProfile(s.guild||{id:s.guildId},s.ownerId,e,{admin});
 const box=decoratedContainer({...s,noMedia:true,kind:'g2',page:page==='home'?'home':page},`# ${emoji('trofeurosa')} ${titles[page]||'Gincana'}`,page==='home'?`Visualizando como: ${profile.label}${profile.simulated?' · Simulação':''}`:'');
 let card;
 if(e && ['home','profile','ranking'].includes(page)){
  const teams=e.teams, ranks=displayRanking(e), stats=[['Equipes',teams.length],['Participantes',teams.reduce((n,t)=>n+t.members.length,0)]];
  if(page==='profile' && s.private)card=addCard(box,{guild:s.guild,kind:'Perfil',title:s.username||'Participante',subtitle:profile.label,stats:[['Pontos',e.scores?.[s.ownerId]||0]],rows:[['Equipe',mine?.name||'Sem equipe'],['Posição da equipe',mine&&ranks.some(t=>t.id===mine.id)?(ranks.findIndex(t=>t.id===mine.id)+1)+'º':'—']]});
  else if(page==='ranking')card=addCard(box,{guild:s.guild,kind:'Ranking',title:e.name,subtitle:'CLASSIFICAÇÃO GERAL',stats,rows:ranks.slice(0,10).map((t,i)=>[(i+1)+'º   '+t.name,t.points+' pts',topPortraits(e,t.id)])});
  else card=addCard(box,{guild:s.guild,kind:'Menu da gincana',title:e.name,subtitle:statuses[e.status]||'Gincana',stats,rows:[['Inscrições',e.enrollment?.open?'Abertas':'Fechadas']]});
 }
 const add=value=>box.addTextDisplayComponents(text(value));
 const finish=()=>{const body=payload(footer(box,s));return page==='notice'&&s.noticeMedia?withPublicationMedia(body,s.noticeMedia,{guildId:s.guildId,eventId:e.id}):{...body,attachments:[],...(card?{files:[card]}:{})};};
 const controls=(...v)=>box.addActionRowComponents(row(...v));
 const back=()=>controls(b(s,'home','🏠 Início'),b(s,'refresh','🔄 Atualizar'));
 if(!s.private){add('Abra seu painel pessoal para acompanhar a gincana. A preparação e as solicitações ficam privadas.');controls(b(s,'open','✨ Abrir meu painel',ButtonStyle.Primary));return finish();}
 if(e?.testSetup?.enabled&&admin)add('-# Modo de teste: a apresentação configurada atende aos cinco dias. Salvar cinco apresentadores distintos retorna ao modo normal.');
 if(s.notice)add(`> ${s.notice}`);
 if(!c.enabled){add('A gincana está desativada. O dono pode ativá-la aqui e começar a preparação.');if(owner)controls(b(s,'enable','✅ Ativar gincana',ButtonStyle.Success));return finish();}
 if(page==='channels'){
  add('Escolha os canais públicos e salve. Inscrições, pistas e avisos têm destinos separados.');
  for(const [key,label]of [['registration','📝 Inscrições públicas'],['mission','🔎 Pistas e missões'],['publication','📣 Avisos gerais']]){
   const id=s.channelDraft?.[key]??(key==='registration'?c.registration.channelId:c[key+'ChannelId']);add(`**${label}:** ${id?`<#${id}>`:'Escolha abaixo'}`);
   box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(customId(s,'channel',key)).setPlaceholder(label).setChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement).setMaxValues(1)));
  }
  controls(b(s,'savechannels','💾 Salvar canais',ButtonStyle.Success),b(s,'home','🏠 Início'));return finish();
 }
 if(page==='presenters'){
  add('Escolha cinco pessoas diferentes, uma para apresentar cada dia. Apresentadores operam a gincana; donos e administradores configurados podem alterar as configurações.');
  for(const spec of FIVE_GAMES){const id=s.presenterDraft?.[spec.day-1]??(c.presenterIds?.[spec.day-1]||(e?.testSetup?.enabled?c.presenterIds?.[0]:null));add(`**Dia ${spec.day} · ${spec.name}:** ${id?`<@${id}>`:'Selecione o apresentador'}`);box.addActionRowComponents(row(new UserSelectMenuBuilder().setCustomId(customId(s,'presenter',String(spec.day))).setPlaceholder(`Dia ${spec.day} · ${spec.name}`).setMaxValues(1)));}
  controls(b(s,'savepresenters','💾 Salvar apresentadores',ButtonStyle.Success),b(s,'home','🏠 Início'));return finish();
 }
 if(!e||e.gincanaFlowVersion!==1){add('Vamos preparar a gincana em três passos: abrir, criar cinco equipes e publicar as inscrições.');if(admin)controls(b(s,'new','🏆 Abrir gincana',ButtonStyle.Primary),...(owner?[b(s,'channels','📍 Canais'),b(s,'presenters','🎤 Apresentadores')]:[]));return finish();}
 if(page==='confirm'){
  add(s.pending?.summary||'Esta confirmação expirou. Volte ao início.');controls(b(s,'confirm','✅ Confirmar',s.pending?.danger?ButtonStyle.Danger:ButtonStyle.Success),b(s,'cancel','↩️ Cancelar'));return finish();
 }
 if(page==='profile'){add('Consulte sua equipe, pontuação e posição atual.');back();return finish();}
 if(page==='home'){
  controls(b(s,'profile','Meu perfil'));
  add(`**${safe(e.name)}** · ${statuses[e.status]}\n> ${admin?'Prepare as equipes, publique as inscrições e apresente os desafios.':'Escolha sua equipe e participe de cinco dias de desafios.'}`);
  add(`${emoji('friends')} **Equipes:** ${e.teams.length}/5 · **Líderes:** ${e.teams.filter(t=>t.leaderId).length}/5\n${emoji('user')} **Sua equipe:** ${mine?safe(mine.name):'Ainda não escolhida'}\n${emoji('receipt')} **Inscrições:** ${e.enrollment.open?'Abertas':'Fechadas'}`);
  separator(box);
  if(admin){controls(b(s,'teams','👥 Equipes',ButtonStyle.Primary),b(s,'signup','📝 Inscrições'),b(s,'days','🎮 Dias e jogos'));controls(b(s,'publications','📣 Pistas e avisos'),b(s,'settings','⚙️ Preparação'));}
  else{controls(b(s,mine?'team':'teams',mine?'👥 Minha equipe':'👥 Escolher equipe',ButtonStyle.Primary,mine?.id||''),b(s,'mine','📝 Minha inscrição'),b(s,'days','🎮 Mini-jogos'));controls(b(s,'clues','🔎 Pistas'),b(s,'ranking','🏆 Ranking'));}
 }else if(page==='teams'){
  add('Cinco equipes, cinco líderes e uma disputa em conjunto. Escolha uma equipe para ver os detalhes.');
  if(e.teams.length)box.addActionRowComponents(menu(s,'teamselect','Conhecer uma equipe',e.teams.map(t=>opt(t.id,`#${t.number} · Equipe ${t.name}`,`${t.members.length} integrantes · ${t.leaderId?'líder escolhido':'vaga de líder'}`))));
  if(admin&&e.teams.length<5)controls(b(s,'createteams',`➕ Criar ${5-e.teams.length} equipe(s)`,ButtonStyle.Primary));
  if(admin)add(e.teams.map(t=>`${emoji(t.provisionStatus==='ready'&&t.reviewChannelId?'confirmacao':'typing')} **${safe(t.name)}** · ${t.provisionStatus==='ready'&&t.reviewChannelId?'Cargos e canais prontos':'Preparando recursos'}`).join('\n')||'As equipes ainda não foram criadas.');back();
 }else if(page==='team'||page==='leadership'){
  const t=e.teams.find(t=>t.id===s.teamId)||mine;if(!t){add('Escolha uma equipe para continuar.');back();return finish();}
  add(`## ${emoji('friends')} Equipe ${safe(t.name)}\n**Número:** ${t.number} · **Integrantes:** ${t.members.length}/${t.maxMembers??c.maxMembersPerTeam}\n**Líder:** ${t.leaderId?`<@${t.leaderId}>`:'Vaga disponível'} · **Vice:** ${t.viceId?`<@${t.viceId}>`:'Não escolhido'}`);
  if(page==='leadership'&&admin){add('Escolha alguém que já pertence à equipe. A mudança será confirmada antes de salvar.');for(const [slot,label]of [['leader','Líder'],['vice','Vice']])box.addActionRowComponents(row(new UserSelectMenuBuilder().setCustomId(customId(s,'leaderselect',slot)).setPlaceholder(`Escolher ${label.toLowerCase()}`).setMaxValues(1)));controls(b(s,'team','↩️ Equipe',ButtonStyle.Secondary,t.id));}
  else{
   if(mine?.id===t.id){if(t.textChannelId)add(`Seu espaço: <#${t.textChannelId}>\n> Conversem, acompanhem as pistas e preparem-se para os jogos.`);controls(b(s,'days','🎮 Ver desafios'),b(s,'ranking','🏆 Ranking'));}
   else if(e.enrollment.open&&!mine)controls(b(s,'apply','📝 Solicitar entrada',ButtonStyle.Primary,t.id),b(s,'applyleader','👑 Quero ser líder',ButtonStyle.Secondary,t.id).setDisabled(!!t.leaderId));
   if(admin||(profile.teamId===t.id&&['leader','vice'].includes(profile.role)))controls(b(s,'requests','📋 Avaliar solicitações',ButtonStyle.Secondary,t.id),...(admin?[b(s,'leadership','👑 Líder e vice',ButtonStyle.Secondary,t.id)]:[]));
   if(admin){add(`**Chat da equipe:** ${t.textChannelId?`<#${t.textChannelId}>`:'Em preparação'}\n**Solicitações privadas:** ${t.reviewChannelId?`<#${t.reviewChannelId}>`:'Em preparação'}`);if(t.provisionStatus!=='ready'||!t.reviewChannelId)add('**Preparação pendente.** O bot precisa Gerenciar cargos/canais e um cargo acima das equipes. Ajuste as permissões e use Preparar recursos novamente.');controls(b(s,'repairresources','🛠️ Preparar recursos novamente',ButtonStyle.Secondary,t.id));}
   if(mine?.id===t.id)controls(b(s,'leave','🚪 Sair da equipe',ButtonStyle.Secondary,t.id));back();
  }
 }else if(page==='mine'){
  const r=e.enrollment.requests.filter(r=>r.userId===s.ownerId).at(-1),t=r&&e.teams.find(t=>t.id===r.teamId);
  add(mine?`Você faz parte da **Equipe ${safe(mine.name)}**. Veja as pistas e prepare-se para os desafios.`:r?`**Equipe ${safe(t?.name)}** · ${states[r.status]}\n> ${r.status==='pending'?'Sua solicitação está com a liderança e administração. Você pode explorar a gincana enquanto aguarda.':'Você pode consultar as equipes e enviar um novo pedido, se as inscrições estiverem abertas.'}`:'Você ainda não enviou uma solicitação. Conheça as equipes e escolha onde deseja participar.');
  if(r?.status==='pending')controls(b(s,'cancelrequest','Cancelar solicitação',ButtonStyle.Secondary,r.id));controls(b(s,'teams','👥 Ver equipes'),b(s,'days','🎮 Conhecer os jogos'));back();
 }else if(page==='signup'){
  add(`**Inscrições ${e.enrollment.open?'abertas':'fechadas'}** · ${e.enrollment.requests.filter(r=>r.status==='pending').length} pedidos em análise\n> Publique um único painel público. Cada pessoa escolhe a equipe e aguarda aprovação no canal privado.`);
  if(admin)controls(b(s,'publish','📨 Publicar inscrições',ButtonStyle.Primary),b(s,'togglesignup',e.enrollment.open?'🔒 Fechar inscrições':'🔓 Reabrir inscrições'),b(s,'requests','📋 Solicitações'));
  back();
 }else if(page==='requests'){
  const allowed=e.teams.filter(t=>admin||(profile.teamId===t.id&&['leader','vice'].includes(profile.role))),pending=e.enrollment.requests.filter(r=>r.status==='pending'&&allowed.some(t=>t.id===r.teamId)&&(!s.teamId||r.teamId===s.teamId)&& (admin||r.kind!=='leader'));
  add('Avalie os pedidos da sua equipe. Candidaturas a líder são decididas pelos administradores.');
  if(s.requestId){const r=pending.find(r=>r.id===s.requestId),t=r&&e.teams.find(t=>t.id===r.teamId);if(r){add(`**Equipe ${safe(t.name)}** · <@${r.userId}>\n**Pedido:** ${r.kind==='leader'?'Liderança':'Entrada na equipe'}`);controls(b(s,'accept','✅ Aceitar',ButtonStyle.Success,r.id),b(s,'reject','Recusar',ButtonStyle.Secondary,r.id));}}
  if(pending.length)box.addActionRowComponents(menu(s,'requestselect','Selecionar pedido para avaliar',pending.slice(s.requestOffset||0,(s.requestOffset||0)+20).map((r,i)=>opt(r.id,`Pedido ${(s.requestOffset||0)+i+1} · ${e.teams.find(t=>t.id===r.teamId)?.name}`,r.kind==='leader'?'Candidatura a líder':'Entrada na equipe','receipt'))));else add('Nenhum pedido pendente para você.');
  if(pending.length>20)controls(b(s,'requestprev','◀️ Anterior').setDisabled(!(s.requestOffset>0)),b(s,'requestnext','Próximos ▶️').setDisabled((s.requestOffset||0)+20>=pending.length));back();
 }else if(page==='days'){
  add('Cada dia tem um desafio e um apresentador. Escolha um jogo para conhecer as regras e abrir seus controles.');
  box.addActionRowComponents(menu(s,'game','Escolher o dia e mini-jogo',FIVE_GAMES.map(g=>opt(g.key,`Dia ${g.day} · ${g.name}`,c.presenterIds?.[g.day-1]?'Apresentador escolhido · abrir jogo':'Conhecer o desafio',g.emoji))));
  if(admin)controls(b(s,'lifecycle',e.status==='preparation'?'▶️ Iniciar gincana':e.status==='running'?'⏸️ Pausar gincana':e.status==='paused'?'▶️ Retomar gincana':'🏆 Gincana encerrada').setDisabled(['finished','archived'].includes(e.status)),...(['running','paused'].includes(e.status)?[b(s,'finish','🏁 Encerrar gincana')]:[]));back();
 }else if(page==='publications'){
  const stats=notificationStats(e);add(`**Avisos privados:** ${stats.sent} enviados · ${stats.pending} na fila · ${stats.blocked} DMs bloqueadas/indisponíveis${stats.uncertain?' · '+stats.uncertain+' envios incertos':''}${stats.limited?' · lote acima de 50 destinatários, não enviado por DM':''}`);
  add(`🔎 **Pistas e missões:** ${c.missionChannelId?`<#${c.missionChannelId}>`:'Escolha o canal em Canais'}\n📣 **Avisos gerais:** ${c.publicationChannelId?`<#${c.publicationChannelId}>`:'Escolha o canal em Canais'}\n> Publique pistas como missões e avisos com seu nome e avatar.`);
  controls(b(s,'writenotice','📣 Escrever aviso',ButtonStyle.Primary),b(s,'missions','🔎 Criar pista / missão'),...(owner?[b(s,'channels','📍 Escolher canais')]:[]));back();
 }else if(page==='notice'){
  add(`### ${safe(s.noticeTitle||'Aviso da comunidade',100)}\n${safe(s.noticeDraft||'Escolha Editar descrição para escrever o comunicado.',1500)}\n-# Prévia para <#${s.noticeChannelId}>`);
  addPublicationGallery(box,s.noticeMedia);
  box.addActionRowComponents(menu(s,'noticefield','Editar aviso',[opt('title','Editar título','Até 100 caracteres','receipt'),opt('body','Editar descrição','Até 1.500 caracteres','megafone'),opt('image','Editar imagem','Envie um anexo ou link no chat','friends')]));
  controls(b(s,'sendnotice','📨 Publicar aviso',ButtonStyle.Success).setDisabled(!s.noticeDraft),b(s,'cancelnotice','Cancelar'),...(s.noticeMedia?[b(s,'removenoticeimage','Remover imagem')]:[]));
 }else if(page==='settings'){
  add('Prepare os canais e os cinco apresentadores. Depois volte às equipes para acompanhar a preparação.');if(owner)controls(b(s,'channels','📍 Canais'),b(s,'presenters','🎤 Cinco apresentadores'),b(s,'automaticchannels','🏗️ Criar canais públicos'));controls(b(s,'teams','👥 Equipes'),b(s,'home','🏠 Início'));
  if(owner)box.addActionRowComponents(menu(s,'settingsmore','Outras configurações',[opt('advanced','Configurações avançadas','Regras, cargos, permissões e opções extras','adminpink'),opt('reset','Redefinir configurações','Desativa a gincana e preserva os dados da competição','receipt')]));
 }else if(page==='ranking'){
  const ranks=displayRanking(e,'equipes',undefined,admin);add(ranks.map((r,i)=>`${i+1}º · **${safe(r.name)}** — ${r.points} pontos`).join('\n')||'Os pontos aparecerão aqui quando a disputa começar.');back();
 }
 return finish();
}
