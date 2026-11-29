import {userTime} from './discordTime.js';
import {stateLabel,kindLabel,dateLabel} from './presentation.js';
import {can} from './capabilities.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {randomUUID} from 'node:crypto';
import {ContainerBuilder, ModalBuilder, LabelBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder} from 'discord.js';
import {newSession, getSession, decoratedContainer, footer, text, row, button, payload as rawPayload, privateError, MessageFlags, ButtonStyle} from '../../services/panels.js';
import {getEvent, findTeam} from '../../services/gincanaService.js';
import {readEvents} from '../../services/gincanaStore.js';
import {requireAccess} from './access.js';
import {liveMission} from './liveState.js';
import {createLiveMission, configurePresence, transitionLive, setArenaRepresentatives, openArenaRound, arbitrateArenaRound, settleArena, validatePresence, arenaTotals, roundRemaining, ARENA_GAMES} from './liveService.js';
import {presenceDiagnostic, validateVoiceChannels} from './voiceObserver.js';
import {requestMissionPublication} from './missionPublication.js';
import {correctTypedAward} from './missionEngine.js';
import {paginate} from './rankingService.js';
import {short} from './ui.js';
import {userError} from '../../services/chatPrompt.js';
function payload(box) {
  const raw=box.toJSON(), nodes=[];const scan=c=>{if(c.type===10)nodes.push(c);for(const child of c.components||[])scan(child);};scan(raw);const footer=nodes.at(-1);let size=nodes.reduce((n,c)=>n+c.content.length,0);
  while(size>3900){const node=nodes.filter(c=>c!==footer&&c.content.length>100).sort((a,b)=>b.content.length-a.content.length)[0];if(!node)break;const old=node.content.length;node.content=node.content.slice(0,Math.max(70,old-(size-3900)-30))+'\n… Consulte outras páginas.';size+=node.content.length-old;}return rawPayload(new ContainerBuilder(raw));
}
const eventFor = s => readEvents(s.guildId).find(e => e.id === s.eventId);
const make = (source, extra = {}) => newSession('vi1', {guild: source.guild, guildId: source.guildId, channel: source.channel, channelId: source.channelId, author: source.author || source.user}, {eventId: getEvent(source.guildId)?.id, type: 'voice', offset: 0, ...extra});
const fp = m => JSON.stringify(m ? {id:m.id,status:m.status,policy:m.voice?.policy,awards:m.awards,arena:m.arena?{...m.arena,runtime:undefined}:null,result:m.result} : null);
const select = (s, a, label, options) => row(new StringSelectMenuBuilder().setCustomId(`${s.kind}:${s.id}:${a}:`).setPlaceholder(label).addOptions(options));
export async function openLiveEntry(message, extra = {}) {
  const a = await requireAccess(message.guild, message.author.id, message.channel, !!extra.adminRequired);
  if (!getEvent(message.guildId)) throw userError('Crie uma edição primeiro.');
  const s = make(message, {...extra, admin:a.admin}), box = decoratedContainer(s, '## 🎙️ Voz e Arena').addTextDisplayComponents(text('Abra seu painel privado. Presença usa somente conexão em voz; Arena tem arbitragem humana. Nenhuma competição é iniciada automaticamente.')).addActionRowComponents(row(button(s, 'open', '🔐 Abrir Voz / Arena')));
  s.message = await message.channel.send({...payload(footer(box,s)),flags:MessageFlags.IsComponentsV2}); return s;
}
export async function openPrivateLive(i, extra = {}) {
  const a = await requireAccess(i.guild,i.user.id,i.channel), s = make(i,{...extra,private:true,admin:a.admin});
  const e = eventFor(s); if (!e) throw userError('Edição não encontrada.');
  if (s.missionId) s.type = e.missions.find(m=>m.id===s.missionId)?.type || s.type;
  if (!s.admin) s.teamId=e.teams.find(t=>t.members.includes(s.ownerId))?.id;
  if (s.teamRef) s.teamId = findTeam(e,s.teamRef).id;
  if (!s.missionId) s.missionId = e.missions.filter(m=>liveMission(m)&&m.type===s.type).at(-1)?.id;
  if (s.intent === 'diagnostico') s.diagnostic = presenceDiagnostic(i.guild);
  if (s.intent === 'validar') s.notice = 'Selecione o clã e use Revisar lacuna: informe prova externa e intervalo real. O bot não conta minutos offline.';
  await i.editReply({...buildLivePanel(s),flags:MessageFlags.IsComponentsV2}); s.message = await i.fetchReply?.(); return s;
}
export function buildLivePanel(s) {
  const e = eventFor(s); if (!e) throw userError('Edição não encontrada.');
  const m = e.missions.find(m=>m.id===s.missionId), box = decoratedContainer(s,'## 🎙️ ZERO TWO • VOZ E ARENA',`${short(e.name,60)} · ${stateLabel(e.status)}${e.emergency?.active?' · manutenção':''}`);
  if (s.liveHandoff) return payload(footer(box.addTextDisplayComponents(text('Esta missão usa os controles próprios de Voz/Arena.')).addActionRowComponents(row(button(s,'livehandoff','Abrir Voz / Arena'))),s));
  if (s.notice) box.addTextDisplayComponents(text(short(s.notice,450)));
  if (s.pending) return payload(footer(box.addTextDisplayComponents(text(short(s.pending.summary,1800))).addActionRowComponents(row(button(s,'confirm','✅ Confirmar e salvar',ButtonStyle.Danger),button(s,'cancel','Cancelar'))),s));
  const part = paginate(e.missions.filter(liveMission),s.offset,10); s.offset=part.page;
  if (part.items.length) box.addActionRowComponents(select(s,'mission','Escolher missão Voz/Arena',part.items.map(m=>({label:`#${m.number} ${m.title}`.slice(0,100),value:m.id}))));
  box.addActionRowComponents(row(button(s,'prev','Anterior').setDisabled(!part.page),button(s,'next','Próxima').setDisabled(part.page===part.pages-1),button(s,'refresh','Atualizar')));
  if (!m || !liveMission(m)) box.addTextDisplayComponents(text('Nenhuma missão selecionada. Staff pode criar um rascunho e confirmar a abertura.'));
  else {
    box.addTextDisplayComponents(text(`**#${m.number} ${short(m.title,80)}** · ${stateLabel(m.status)}\n${m.opensAt?'Janela: '+m.opensAt+' → '+m.closesAt:'Abertura e encerramento manuais.'}`));
    if (m.type==='voice') {
      const v=m.voice,p=v.policy, teams=paginate(e.teams,s.teamPage||0,8);s.teamPage=teams.page;
      box.addTextDisplayComponents(text(`${p.minMembers} membros elegíveis no mesmo canal por ${p.durationMs/60000} minutos contínuos · +10 fixos por clã, uma vez.\n${teams.items.map(t=>{const w=v.windows[t.id];return `#${t.number} ${short(t.name,35)}: ${m.awards.some(a=>a.teamId===t.id)?'premiado':w?.state||'aguardando'} · ${w?.count||0} presentes · ${w?.state==='observing'?Math.floor((w.lastAt-w.startAt)/1000):0}s observados`;}).join('\n')||'Nenhum clã.'}\nLacunas aguardam revisão humana; silêncio/mute não prova desatenção.`));
      box.addActionRowComponents(row(button(s,'teamPrev','Clãs anteriores').setDisabled(!teams.page),button(s,'teamNext','Próximos clãs').setDisabled(teams.page===teams.pages-1)));
      if(s.admin) {
        const w=v.windows[s.teamId], pending=v.evidence.filter(v=>v.teamId===s.teamId&&v.state==='uncertain'&&!m.voice.reviews.some(r=>r.evidenceId===v.id));
        box.addTextDisplayComponents(text(`Canais: ${p.channelIds.map(id=>`<#${id}>`).join(', ')}\nClã selecionado: #${e.teams.find(t=>t.id===s.teamId)?.number||'—'} · lacunas pendentes: ${pending.length}\n${w?.memberIds?.length?'IDs atuais (somente staff): '+w.memberIds.slice(0,10).join(', ')+' (até 10 IDs nesta tela)':''}${pending.at(-1)?'\nÚltima lacuna: '+pending.at(-1).id+' · '+dateLabel(pending.at(-1).startAt):''}`));
        box.addActionRowComponents(row(button(s,'policy','Configurar canais / regra'),button(s,'diagnostic','Diagnóstico'),button(s,'review','Revisar lacuna').setDisabled(!pending.length)));
      }
    } else {
      const a=m.arena,r=a.rounds.at(-1), totals=arenaTotals(m), teams=paginate(Object.keys(totals),s.teamPage||0,8);s.teamPage=teams.page;
      box.addTextDisplayComponents(text(`Quatro representantes por clã · uma substituição autorizada antes de iniciar.\n${teams.items.map(tid=>`#${e.teams.find(t=>t.id===tid)?.number||'?'}: ${totals[tid]} na Arena · ${a.invalid[tid]?.length?'representante inelegível':'inscrito'}`).join('\n')||'Inscreva pelo menos dois clãs.'}\nRodadas: ${a.rounds.length} · ${r?`${ARENA_GAMES[r.game].name}: ${stateLabel(r.status)} · ${Math.ceil(roundRemaining(r,Date.now())/1000)}s restantes`:'nenhuma'}\n${a.clockReview?'Cronômetro incerto: staff precisa retomar explicitamente.\n':''}${m.result?'Resultado confirmado: '+m.result.placements.filter(v=>teams.items.includes(v.teamId)).map(v=>`${v.place}º clã #${e.teams.find(t=>t.id===v.teamId)?.number||'?'} (+${(()=>{const a=m.awards.find(a=>a.teamId===v.teamId&&a.stageId==='arena');return a?(a.reversedAt?0:a.points):v.points;})()})`).join(' · '):'Classificação definitiva só após confirmação da staff.'}`));
      box.addActionRowComponents(row(button(s,'teamPrev','Clãs anteriores').setDisabled(!teams.page),button(s,'teamNext','Próximos clãs').setDisabled(teams.page===teams.pages-1)));
      const own=e.teams.find(t=>t.members.includes(s.ownerId));
      if(!s.admin&&own&&can({action:'representative.assign',event:e,team:own,userId:s.ownerId,config:readGincanaConfig(s.guildId),mission:m})&&!a.representatives[own.id])box.addActionRowComponents(row(button(s,'representatives','Inscrever quatro representantes')));
      if(s.admin) {box.addTextDisplayComponents(text(`${r?'Rodada staff: '+short(r.prompt,250)+'\n'+r.rules+'\nTurnos: '+Object.entries(r.turns).filter(([tid])=>teams.items.includes(tid)).map(([tid,uid])=>'#'+e.teams.find(t=>t.id===tid)?.number+': <@'+uid+'>').join(' · '):''}\nPrêmios nesta página: ${m.awards.filter(v=>teams.items.includes(v.teamId)).map(v=>'#'+e.teams.find(t=>t.id===v.teamId)?.number+': '+v.id).join(' · ')||'nenhum'}`||'Staff fornece temas e arbitra resultados. Sem reconhecimento de fala/mímica.'));box.addActionRowComponents(row(button(s,'representatives','Representantes'),button(s,'round','Nova rodada'),button(s,'arbitrate','Arbitrar rodada'),button(s,'cancelround','Anular rodada')));}
    }
    if(s.admin) {box.addActionRowComponents(row(button(s,'start','Abrir'),button(s,'pause',m.status==='paused'?'Retomar':'Pausar'),button(s,'close','Encerrar'),button(s,'cancelmission','Cancelar')));box.addActionRowComponents(row(button(s,'publish','Publicar / atualizar painel'),button(s,'correct','Corrigir prêmio'),...(m.type==='arena'?[button(s,'settle','Confirmar resultado')]:[])));}
  }
  if(s.diagnostic&&s.admin) box.addTextDisplayComponents(text(short((s.diagnostic.reasons.join('\n')||'Gateway/intents disponíveis. Verifique os canais configurados e estados abaixo.')+'\n'+(s.diagnostic.channels||[]).map(c=>'Missão #'+c.missionId+' · '+c.channelId+': '+(c.eligible?'elegível':'inválido/sem ViewChannel/AFK')).join('\n')+'\n'+s.diagnostic.privacy,900)));
  if(s.admin&&e.teams.length) box.addActionRowComponents(select(s,'team','Escolher clã para administrar',e.teams.map(t=>({label:`#${t.number} ${t.name}`.slice(0,100),value:t.id}))));
  if(s.admin) box.addActionRowComponents(row(button(s,'createvoice','Criar presença'),button(s,'createarena','Criar Arena'),button(s,'myrothvoice','Myroth fase 1'),button(s,'myrotharena','Myroth fase 5')));
  return payload(footer(box,s));
}
const formActions = ['createvoice','createarena','myrothvoice','myrotharena','policy','representatives','round','arbitrate','cancelround','review','settle','correct'];
function form(s,kind,fields,m) {
  s.form={kind,token:randomUUID().slice(0,12),expires:Math.min(s.expires,Date.now()+600000),missionId:s.missionId,teamId:s.teamId,expected:fp(m)};
  const modal=new ModalBuilder().setCustomId(`vi1:${s.id}:input:${s.form.token}`).setTitle('Voz / Arena • revisão privada');
  for(const [id,label,max,value]of fields){const input=new TextInputBuilder().setCustomId(id).setStyle(max>100?TextInputStyle.Paragraph:TextInputStyle.Short).setMaxLength(max).setRequired(true);if(value)input.setValue(String(value));modal.addLabelComponents(new LabelBuilder().setLabel(label).setTextInputComponent(input));}return modal;
}
async function access(i,s,staff=false){const member=await i.guild.members.fetch({user:i.user.id,force:true});if(!member||member.user.bot)throw userError('Membro humano atual necessário.');const a=await requireAccess(i.guild,i.user.id,i.channel,staff);s.admin=a.admin;if(getEvent(i.guildId)?.id!==s.eventId)throw userError('Edição corrente mudou; reabra o painel.');return {admin:a.admin,actorId:i.user.id,operationId:`int:${i.id}`};}
async function validateReps(i,e,teamId,ids){const t=findTeam(e,teamId);for(const id of ids){const member=await i.guild.members.fetch({user:id,force:true});if(member.user.bot||member.pending||!t.members.includes(id))throw userError('Representantes devem ser membros humanos elegíveis deste clã.');}}
export async function handleLiveInteraction(i){
  if((!i.isMessageComponent?.()&&!i.isModalSubmit?.())||!i.customId?.startsWith('vi1:'))return false;
  let s,locked=false;
  try{
    s=getSession(i,'vi1');const a=i.customId.split(':')[2],readActions=['open','refresh','mission','team','prev','next','teamPrev','teamNext'];
    if(a==='open')await i.deferReply({flags:MessageFlags.Ephemeral});else if(!formActions.includes(a))await i.deferUpdate();
    const representativeAction=a==='representatives'||(a==='input'&&s.form?.kind==='representatives')||(a==='confirm'&&s.pending?.kind==='representatives');
    let ctx=await access(i,s,!readActions.includes(a)&&!representativeAction);
    if(!ctx.admin&&representativeAction){const current=eventFor(s),own=current.teams.find(t=>t.members.includes(i.user.id)),m=current.missions.find(m=>m.id===s.missionId);if(!own||s.teamId!==own.id||m?.type!=='arena'||m.arena.representatives[own.id]||!can({action:'representative.assign',event:current,team:own,userId:i.user.id,config:readGincanaConfig(i.guildId),mission:m}))throw userError('Liderança/capacidade revogada ou clã incorreto.');}
    if(a==='open'){await openPrivateLive(i,{type:s.type,intent:s.intent,teamRef:s.teamRef});return true;}
    if(!s.private)throw userError('Abra o painel privado.');if(s.busy)throw userError('Aguarde a operação anterior.');s.busy=true;locked=true;
    const e=eventFor(s),m=e.missions.find(m=>m.id===s.missionId);
    if(formActions.includes(a)){
      let fields;
      if(['createvoice','myrothvoice','policy'].includes(a)) fields=[['title','Título',80,m?.title||'Presença em call'],['channels','IDs canais de voz, separados por espaço',210,m?.voice?.policy.channelIds.join(' ')||''],['minimum','Mínimo simultâneo (Myroth: 5)',2,m?.voice?.policy.minMembers||5],['minutes','Minutos contínuos (Myroth: 20)',3,(m?.voice?.policy.durationMs||1200000)/60000]];
      else if(['createarena','myrotharena'].includes(a))fields=[['title','Título',80,'Arena em call']];
      else {if(!m)throw userError('Escolha missão.');if(a==='representatives'){if(!s.teamId)throw userError('Escolha clã.');fields=[['ids','Quatro IDs de representantes',90,m.arena?.representatives[s.teamId]?.join(' ')||''],['reason','Justificativa (substituição: obrigatória)',400,'Inscrição inicial']];}else if(a==='round')fields=[['game','quem / mimica / quiz / stop',10,'quem'],['prompt','Tema ou instrução privada da rodada',400,''],['seconds','Duração em segundos (10–1800)',4,'60'],['attempts','Tentativas por clã (1–20)',2,'3']];else if(['arbitrate','cancelround'].includes(a))fields=[...(a==='arbitrate'?[['scores','Clã:pontos:tentativas separados por espaço',800,'']]:[]),['reason','Decisão privada da arbitragem',400,'']];else if(a==='review')fields=[['start','Início comprovado: horário Discord',35,''],['end','Fim comprovado: horário Discord',35,''],['reason','Prova externa / justificativa privada',400,'']];else if(a==='correct')fields=[['award','ID do prêmio (resumo staff / diagnóstico)',40,''],['amount','Valor corrigido do bônus',13,'10'],['reason','Justificativa privada',400,'']];else fields=[['order','Ordem dos clãs em empate (ou nenhum)',200,'nenhum'],['reason','Justificativa de desempate (ou sem empate)',400,'Sem empate']];}
      if(a==='policy')fields=fields.filter(([id])=>id!=='title');
      await i.showModal(form(s,a,fields,m));return true;
    }
    if(a==='input'){
      const f=s.form;if(!f||f.token!==i.customId.split(':')[3]||Date.now()>f.expires||f.missionId!==s.missionId||f.teamId!==s.teamId||f.expected!==fp(m))throw userError('Formulário expirado ou contexto alterado.');s.form=null;
      const v=k=>i.fields.getTextInputValue(k).trim(),p={kind:f.kind,expected:f.expected,missionId:s.missionId,teamId:s.teamId};
      if(['createvoice','myrothvoice','policy'].includes(f.kind)){p.title=f.kind==='policy'?m.title:v('title');p.policy={channelIds:v('channels').split(/[,\s]+/),minMembers:Number(v('minimum')),minutes:Number(v('minutes')),myroth:f.kind==='myrothvoice'};await validateVoiceChannels(i.guild,p.policy.channelIds);}
      else if(['createarena','myrotharena'].includes(f.kind)){p.title=f.kind==='policy'?m.title:v('title');p.policy={myroth:f.kind==='myrotharena'};}
      else if(f.kind==='representatives'){p.ids=v('ids').split(/[,\s]+/);p.reason=v('reason');await validateReps(i,e,p.teamId,p.ids);}
      else if(f.kind==='round')p.spec={game:v('game'),prompt:v('prompt'),seconds:Number(v('seconds')),attempts:Number(v('attempts'))};
      else if(['arbitrate','cancelround'].includes(f.kind)){p.roundId=m?.arena?.rounds.at(-1)?.id;p.reason=v('reason');p.scores={};if(f.kind==='arbitrate')for(const cell of v('scores').split(/\s+/)){const [ref,score,attempts,...extra]=cell.split(':');if(extra.length||score===undefined||attempts===undefined)throw userError('Use clã:pontos:tentativas.');const tid=findTeam(e,ref).id;if(p.scores[tid])throw userError('Clã repetido.');p.scores[tid]={score:Number(score),attempts:Number(attempts)};}}
      else if(f.kind==='review'){p.review={evidenceId:m?.voice?.evidence.filter(v=>v.teamId===p.teamId&&v.state==='uncertain'&&!m.voice.reviews.some(r=>r.evidenceId===v.id)).at(-1)?.id,startAt:userTime(v('start'),{allowDuration:false}),endAt:userTime(v('end'),{allowDuration:false}),reason:v('reason')};}
      else if(f.kind==='correct'){p.awardId=v('award');p.amount=Number(v('amount'));p.reason=v('reason');}
      else {p.tieOrder=v('order')==='nenhum'?[]:v('order').split(/[,\s]+/).map(ref=>findTeam(e,ref).id);p.reason=v('reason');}
      const actionLabel={createvoice:'Criar presença',myrothvoice:'Criar presença Myroth',policy:'Salvar regra de presença',createarena:'Criar Arena',myrotharena:'Criar Arena Myroth',representatives:'Salvar representantes',round:'Criar rodada',arbitrate:'Salvar arbitragem',cancelround:'Anular rodada',review:'Registrar revisão',correct:'Corrigir prêmio',settle:'Confirmar resultado'}[p.kind]||'Salvar alterações';
      const details=[p.title?'**Atividade:** '+short(p.title,80):'',p.policy?.channelIds?'**Canais:** '+p.policy.channelIds.map(id=>'<#'+id+'>').join(' '):'',p.policy?.minMembers?'**Presença:** '+p.policy.minMembers+' pessoas por '+p.policy.minutes+' minutos':'',p.ids?'**Representantes:** '+p.ids.map(id=>'<@'+id+'>').join(' '):'',p.spec?'**Rodada:** '+short(p.spec.prompt,400)+' • '+p.spec.seconds+' segundos • '+p.spec.attempts+' tentativas':'',p.scores?'**Arbitragem:**\n'+Object.entries(p.scores).map(([tid,v])=>'Equipe #'+e.teams.find(t=>t.id===tid)?.number+': '+v.score+' pontos • '+v.attempts+' tentativas').join('\n'):'',p.review?'**Intervalo revisado:** '+dateLabel(p.review.startAt)+' → '+dateLabel(p.review.endAt):'',p.amount!=null?'**Novo bônus:** '+p.amount:'',p.tieOrder?.length?'**Desempate:** '+p.tieOrder.map(id=>'#'+e.teams.find(t=>t.id===id)?.number).join(' → '):''].filter(Boolean).join('\n');
      p.summary=`### ${actionLabel}\n${details}${p.reason?'\n**Motivo privado:** '+short(p.reason,400):''}\n> Revise antes de confirmar. A validação de presença com prova externa continua sendo responsabilidade da staff.`;s.pending=p;
    }else if(a==='confirm'){
      const p=s.pending;if(!p||p.missionId!==s.missionId||p.teamId!==s.teamId||p.expected!==fp(m))throw userError('Confirmação expirada/contexto alterado.');
      if(p.policy?.channelIds)await validateVoiceChannels(i.guild,p.policy.channelIds);
      if(p.ids)await validateReps(i,eventFor(s),p.teamId,p.ids);
      if(['abrir','retomar'].includes(p.transition)&&m?.type==='arena')for(const [tid,ids]of Object.entries(m.arena.representatives))await validateReps(i,eventFor(s),tid,ids);
      ctx=await access(i,s,p.kind!=='representatives');if(p.expected!==fp(eventFor(s).missions.find(m=>m.id===s.missionId)))throw userError('Estado mudou durante validação.');
      ctx={...ctx,reason:p.reason,confirmed:true};
      if(['createvoice','myrothvoice','createarena','myrotharena'].includes(p.kind))s.missionId=createLiveMission(i.guildId,s.eventId,p.kind.includes('voice')?'voice':'arena',p.title,p.policy,ctx);
      else if(p.kind==='policy')configurePresence(i.guildId,s.eventId,m.id,p.policy,ctx);
      else if(p.kind==='transition')transitionLive(i.guildId,s.eventId,m.id,p.transition,ctx);
      else if(p.kind==='representatives')setArenaRepresentatives(i.guildId,s.eventId,m.id,p.teamId,p.ids,ctx);
      else if(p.kind==='round')openArenaRound(i.guildId,s.eventId,m.id,p.spec,ctx);
      else if(['arbitrate','cancelround'].includes(p.kind))arbitrateArenaRound(i.guildId,s.eventId,m.id,p.roundId,p.scores,p.reason,ctx,{cancel:p.kind==='cancelround'});
      else if(p.kind==='review')validatePresence(i.guildId,s.eventId,m.id,p.teamId,p.review,ctx);
      else if(p.kind==='settle')settleArena(i.guildId,s.eventId,m.id,ctx,{tieOrder:p.tieOrder,reason:p.reason});
      else if(p.kind==='correct')correctTypedAward(i.guildId,s.eventId,m.id,p.awardId,p.amount,p.reason,ctx);
      else if(p.kind==='publish'){if(e.emergency?.active)throw userError('Manutenção ativa.');requestMissionPublication(i.guildId,s.eventId,m.id,{automatic:true,renew:true,actorId:i.user.id,username:i.user.username});}
      else throw userError('Operação inválida.');
      s.pending=null;s.notice='Alteração salva. Publicações dependem da outbox/Discord; confira o estado.';
    }else if(a==='cancel')s.pending=null;
    else if(['start','pause','close','cancelmission','publish'].includes(a)){if(!liveMission(m))throw userError('Escolha missão.');s.pending={kind:a==='publish'?'publish':'transition',transition:{start:'abrir',pause:m.status==='paused'?'retomar':'pausar',close:'encerrar',cancelmission:'cancelar'}[a],missionId:s.missionId,teamId:s.teamId,expected:fp(m),summary:`Confirmar ${a} na missão #${m.number}? ${a==='start'?'A contagem/competição só começa em edição ativa.':''} ${a==='close'?'Encerrar não confirma nem premia a Arena.':''}`};}
    else if(a==='mission'){s.missionId=i.values[0];s.notice=null;s.teamPage=0;}
    else if(a==='team'){s.teamId=i.values[0];s.form=null;s.pending=null;}
    else if(a==='diagnostic'){s.diagnostic=presenceDiagnostic(i.guild);s.notice=`🏅 ${m?.awards.length||0} prêmios registrados. Consulte o resultado para revisar.`;}
    else if(['prev','next'].includes(a))s.offset=Math.max(0,s.offset+(a==='next'?1:-1));
    else if(['teamPrev','teamNext'].includes(a))s.teamPage=Math.max(0,(s.teamPage||0)+(a==='teamNext'?1:-1));
    else if(a!=='refresh')throw userError('Ação inválida.');
    await i.editReply(buildLivePanel(s));
  }catch(error){await privateError(i,error);}finally{if(locked)s.busy=false;}return true;
}
