import {discordTime,userTime} from './discordTime.js';
import {stateLabel,kindLabel,dateLabel} from './presentation.js';
import {randomUUID} from 'node:crypto';
import {StringSelectMenuBuilder,UserSelectMenuBuilder,AttachmentBuilder,escapeMarkdown} from 'discord.js';
import {newSession,getSession,decoratedContainer,footer,text,row,button,payload,MessageFlags,privateError,ButtonStyle} from '../../services/panels.js';
import {requireAccess} from './access.js';
import {getEvent,validateMember} from '../../services/gincanaService.js';
import {userError} from '../../services/chatPrompt.js';
import {form} from './ui.js';
import {paginate} from './rankingService.js';
import * as reg from './registrationService.js';
import {requestRegistrationPost} from './registrationPublisher.js';
import {flushTeams,provisioningSummary} from './provisioningService.js';
const make=(source,eventId,extra={})=>newSession('rf1',{...source,author:source.author||source.user},{eventId,page:'home',offset:0,...extra});
const safe=value=>escapeMarkdown(String(value||''));
export async function openRegistrationEntry(message,page='home',intent=''){
 await requireAccess(message.guild,message.author.id,message.channel,page!=='home');
 const event=getEvent(message.guildId);if(!event)throw userError('Crie uma edição primeiro.');
 const s=make(message,event.id,{initialPage:page,initialIntent:intent});
 s.message=await message.channel.send({...payload(footer(decoratedContainer(s,'## 📝 Inscrições').addTextDisplayComponents(text('Abra seu painel privado para participar ou gerenciar esta edição.')).addActionRowComponents(row(button(s,'open','🔐 Abrir inscrições'))),s)),flags:MessageFlags.IsComponentsV2});return s;
}
export function buildRegistrationPanel(s){
 const e=reg.eventById(s.guildId,s.eventId);if(!e)throw userError('Edição não encontrada.');const r=reg.registrationFor(e,s.guildId),mine=r.entries.findLast(x=>x.userId===s.ownerId),policy=reg.registrationPolicy(s.guildId);
 const box=decoratedContainer(s,'## 📝 GINCANA • INSCRIÇÕES',`${safe(e.name)} · ${e.status==='preparation'?'Preparação':'Somente consulta'}`);
 box.addTextDisplayComponents(text(`Estado: **${reg.registrationOpen(e,r)?'Abertas':'Fechadas'}** · ${reg.occupied(e,r)}/${r.limit} vagas ocupadas\nFila: ${r.entries.filter(x=>x.status==='waitlisted').length}\n${safe(r.rules)}${s.notice?`\n${safe(s.notice)}`:''}`));
 if(s.admin){const task=e.outbox.find(t=>t.type==='registration_panel');box.addTextDisplayComponents(text(`Painel público: ${task?.status||'Não publicado'}${e.registrationPanel?.messageId?` · mensagem ${e.registrationPanel.messageId}`:''}${task?.lastError?' · '+safe(task.lastError):''}`));}
 if(s.pending){box.addTextDisplayComponents(text(s.pending.summary));box.addActionRowComponents(row(button(s,'confirm','✅ Confirmar',ButtonStyle.Danger),button(s,'cancel','Cancelar')));return payload(footer(box,s));}
 if(s.admin&&s.page==='draw'){
  const p=r.drawPreview;box.addTextDisplayComponents(text(p?`Prévia: ${p.assignments.length} pessoas\n${e.teams.map(t=>`#${t.number} ${safe(t.name)}: ${t.members.length} → ${p.sizes[t.id]}`).join('\n')}\nLíder, vice, membros atuais, bônus e saldos são preservados. Vínculos lógicos serão salvos juntos; cargos/canais podem continuar pendentes.`:'Sem prévia. Feche inscrições e gere outra.'));
  if(p?.status==='preview'){const part=paginate(p.assignments,s.offset,10);s.offset=part.page;box.addTextDisplayComponents(text(`Atribuições · página ${part.page+1}/${part.pages}\n${part.items.map(a=>`<@${a.userId}> → #${e.teams.find(t=>t.id===a.teamId)?.number}${a.pinned?' (fixado)':''}`).join('\n')}`));box.addActionRowComponents(row(button(s,'prev','Anterior').setDisabled(!part.page),button(s,'next','Próxima').setDisabled(part.page===part.pages-1)));}
  if(p?.status==='preview')box.addActionRowComponents(row(button(s,'drawconfirm','Revisar distribuição',ButtonStyle.Danger)));
 }else if(s.admin&&['list','wait'].includes(s.page)){
  const part=paginate(r.entries.filter(x=>s.page==='wait'?x.status==='waitlisted':['registered','waitlisted','assigned'].includes(x.status)),s.offset,10);s.offset=part.page;
  box.addTextDisplayComponents(text(`Página ${part.page+1}/${part.pages}\n${part.items.map(x=>`#${x.sequence} · <@${x.userId}> · ${stateLabel(x.status)}${x.leadershipInterest?' · interesse em liderança':''}\n${x.availability?`Disponibilidade: ${safe(x.availability)}`:''}`).join('\n')||'Sem inscrições.'}`));
  if(part.items.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`rf1:${s.id}:entry:`).setPlaceholder('Selecionar inscrição para fixar equipe').addOptions(part.items.map(x=>({label:`#${x.sequence} · ${x.userId} · ${stateLabel(x.status)}`.slice(0,100),value:x.id})))));
  if(s.entryId){const entry=r.entries.find(x=>x.id===s.entryId);if(entry?.status==='registered'){if(e.teams.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`rf1:${s.id}:pin:`).setPlaceholder('Equipe fixa (staff)').addOptions(e.teams.map(t=>({label:`#${t.number} ${t.name}`.slice(0,100),value:t.id})))));box.addActionRowComponents(row(button(s,'unpin','Remover fixação')));}}
  box.addActionRowComponents(row(button(s,'prev','Anterior').setDisabled(!part.page),button(s,'next','Próxima').setDisabled(part.page===part.pages-1),button(s,'csv','Exportar CSV')));
 }else if(s.page==='groups'){
  const groups=r.groups.filter(g=>g.status==='pending'&&(s.admin||g.userIds.includes(s.ownerId))),part=paginate(groups,s.offset,5);s.offset=part.page;
  box.addTextDisplayComponents(text(part.items.map((g,n)=>`**${n+1}.** ${g.userIds.map(id=>`<@${id}>`).join(', ')} · consentimentos ${g.consents.length}/${g.userIds.length}`).join('\n')||'Nenhum convite pendente.'));
  if(part.items.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`rf1:${s.id}:group:`).setPlaceholder('Selecionar convite/pedido').addOptions(part.items.map((g,n)=>({label:`Pedido ${n+1} · ${g.consents.length}/${g.userIds.length}`,value:g.id})))));
  if(s.groupId){const g=groups.find(g=>g.id===s.groupId);if(g)box.addActionRowComponents(row(...(s.admin?[button(s,'approvegroup','Aprovar'),button(s,'denygroup','Recusar')]:[button(s,'consent','Aceitar convite'),button(s,'decline','Recusar convite')])));}
  box.addActionRowComponents(row(button(s,'prev','Anterior').setDisabled(!part.page),button(s,'next','Próxima').setDisabled(part.page===part.pages-1)));
 }else if(s.page==='newgroup'&&policy.groupsEnabled){
  box.addTextDisplayComponents(text('Selecione até 9 convidados. Cada pessoa deve abrir o próprio painel e consentir. A staff decide depois; pessoas novas entram no final da fila, sem garantia da mesma equipe.'));
  box.addActionRowComponents(row(new UserSelectMenuBuilder().setCustomId(`rf1:${s.id}:requestgroup:`).setPlaceholder('Convidar participantes').setMinValues(1).setMaxValues(9)));
 }else{
  box.addTextDisplayComponents(text(`**Sua inscrição:** ${mine?`${mine.status} · sequência ${mine.sequence}`:'Ainda não inscrito'}${mine?.status==='waitlisted'?` · posição ${r.entries.filter(x=>x.status==='waitlisted'&&x.sequence<=mine.sequence).length} na fila`:''}\nInteresse em liderança e disponibilidade são opcionais e consultados pela staff em privado.`));
  box.addActionRowComponents(row(button(s,'join','✅ Participar',ButtonStyle.Success).setDisabled(!reg.registrationOpen(e,r)),button(s,'preferences','Interesse / disponibilidade'),button(s,'withdraw','❌ Desistir')));
  if(policy.groupsEnabled)box.addActionRowComponents(row(button(s,'newgroup','Pedir inscrição em grupo'),...(!s.admin?[button(s,'groups','Meus convites')]:[])));
  if(s.admin){box.addActionRowComponents(row(button(s,'state',r.status==='open'?'Fechar inscrições':'Abrir inscrições'),button(s,'configure','Configurar edição'),button(s,'publish','Publicar painel')));box.addActionRowComponents(row(button(s,'list','Inscritos'),button(s,'wait','Espera'),button(s,'groups','Pedidos de grupo')));box.addActionRowComponents(row(button(s,'preview','Prévia do sorteio'),button(s,'reconcile','Revalidar fila'),button(s,'repair','Reparar painel')));}
 }
 box.addActionRowComponents(row(button(s,'home','Voltar / atualizar')));return payload(footer(box,s));
}
export async function openPrivateRegistration(i,eventId){const s=make(i,eventId,{private:true});await freshAccess(i,s);await i.editReply({...buildRegistrationPanel(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return s;}
async function freshAccess(i,s,admin=false){if(!(await reg.eligibleMembers(i.guild,[i.user.id])).has(i.user.id))throw userError('Escolha uma pessoa que esteja no servidor.');const access=await requireAccess(i.guild,i.user.id,i.channel,admin);s.admin=access.admin;return access;}
export async function handleRegistrationInteraction(i){
 if((!i.isMessageComponent?.()&&!i.isModalSubmit?.())||!/^rf(p)?1:/.test(i.customId||''))return false;
 let s,locked=false;
 try{
  if(i.customId.startsWith('rfp1:')){
   await i.deferReply({flags:MessageFlags.Ephemeral});const event=reg.eventById(i.guildId,i.customId.split(':')[1]);
   if(!event?.registrationPanel?.enabled||event.registrationPanel.channelId!==i.channelId||event.registrationPanel.messageId!==i.message?.id)throw userError('Painel de inscrições substituído ou inválido.');
   s=make(i,event.id,{private:true});await freshAccess(i,s);await i.editReply({...buildRegistrationPanel(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return true;
  }
  s=getSession(i,'rf1');const a=i.customId.split(':')[2];await freshAccess(i,s);
  if(a==='open'){await i.deferReply({flags:MessageFlags.Ephemeral});const intent=s.initialIntent;s=make(i,s.eventId,{private:true,page:s.initialPage||'home'});if(['abrir','fechar'].includes(intent))s.pending={kind:'state',status:intent==='abrir'?'open':'closed',summary:`Confirmar ${intent==='abrir'?'abertura':'fechamento'} das inscrições desta edição?`};await freshAccess(i,s);if(s.page!=='home'&&!s.admin)throw userError('Consulta exclusiva da staff.');await i.editReply({...buildRegistrationPanel(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return true;}
  if(!s.private)throw userError('Abra primeiro seu painel privado.');if(s.busy)throw userError('Aguarde a operação anterior.');s.busy=true;locked=true;
  const event=reg.eventById(i.guildId,s.eventId);if(!event)throw userError('Edição não encontrada.');const r=reg.registrationFor(event,i.guildId);
  const ctx={actorId:i.user.id,admin:s.admin,operationId:`int:${i.id}`};
  const admin=()=>{if(!s.admin)throw userError('Somente administradores da gincana.');};
  if(['preferences','configure'].includes(a)){
   if(a==='configure'){admin();s.registrationFormBase=JSON.stringify(r);}s.formToken=randomUUID().slice(0,12);s.formExpires=Math.min(s.expires,Date.now()+600000);
   const fields=a==='preferences'?[['interest','Interesse em liderança? sim/não','não'],['availability','Disponibilidade (ou - para vazio)','-',true,true]]:[['limit','Limite desta edição','200',true,false,String(r.limit)],['opensAt','Abertura: horário Discord ou 30m (opcional)','Sem agendamento',false,false,r.opensAt?discordTime(r.opensAt):''],['closesAt','Fechamento: horário Discord ou 1h (opcional)','Sem agendamento',false,false,r.closesAt?discordTime(r.closesAt):''],['rules','Regras (até 400 caracteres)','Como participar',false,true,r.rules||'']];
   await i.showModal(form(s,`input${a}`,a==='preferences'?'Preferências de inscrição':'Configurar inscrições',fields,s.formToken));return true;
  }
  await i.deferUpdate();
  if(a.startsWith('input')){
   if(!s.formToken||s.formToken!==i.customId.split(':')[3]||Date.now()>s.formExpires)throw userError('Formulário expirado.');s.formToken=null;
   const receivedAt=Date.now(),field=k=>{const v=i.fields.getTextInputValue(k).trim();return v==='-'?'':v;};
   if(a==='inputpreferences'){if(!['sim','não','nao'].includes(field('interest').toLowerCase()))throw userError('Responda sim ou não.');s.preferences={leadershipInterest:field('interest').toLowerCase()==='sim',availability:field('availability')};if(r.entries.some(e=>e.userId===i.user.id&&['registered','waitlisted'].includes(e.status))){reg.updateRegistrationPreferences(i.guildId,s.eventId,s.preferences,ctx);s.notice='Preferências salvas sem mudar sua posição na fila.';}else s.notice='Preferências prontas. Clique em Participar para salvar.';}
   else if(a==='inputconfigure'){admin();if(s.registrationFormBase!==JSON.stringify(r))throw userError('As inscrições mudaram enquanto você editava. Reabra o formulário.');s.pending={kind:'configure',expected:JSON.stringify(r),values:{limit:Number(field('limit')),opensAt:userTime(field('opensAt'),{now:receivedAt,original:r.opensAt}),closesAt:userTime(field('closesAt'),{now:receivedAt,original:r.closesAt}),rules:field('rules')},summary:'Salvar limite, período e regras desta edição? Não abre inscrições automaticamente.'};}
   else throw userError('Formulário inválido.');
  }else if(a==='join'){
   await freshAccess(i,s);reg.joinRegistration(i.guildId,s.eventId,ctx,s.preferences||{});await reg.reconcileQueue(i.guild,s.eventId,{...ctx,operationId:`int:${i.id}:queue`});s.notice='Inscrição salva. Consulte o estado e a posição exibidos neste painel.';
  }else if(a==='withdraw'){s.pending={kind:'withdraw',summary:'Confirmar desistência da inscrição? Isso não retira alguém já distribuído em equipe. Uma nova inscrição entrará no final da fila.'};}
  else if(a==='state'){admin();s.pending={kind:'state',status:r.status==='open'?'closed':'open',summary:`Confirmar ${r.status==='open'?'fechamento':'abertura'} das inscrições? O período configurado continua obrigatório.`};}
  else if(a==='preview'){admin();await reg.reconcileQueue(i.guild,s.eventId,ctx);const updated=reg.eventById(i.guildId,s.eventId),ids=reg.registrationFor(updated,i.guildId).entries.filter(e=>e.status==='registered').map(e=>e.userId),eligible=await reg.eligibleMembers(i.guild,ids);await freshAccess(i,s,true);reg.previewDraw(i.guildId,s.eventId,eligible,{...ctx,operationId:`int:${i.id}:preview`});s.page='draw';}
  else if(a==='drawconfirm'){admin();if(!r.drawPreview)throw userError('Gere outra prévia.');s.pending={kind:'draw',previewId:r.drawPreview.id,summary:'Confirmar a distribuição mostrada na prévia? A elegibilidade será verificada de novo. Atribuições lógicas são atômicas; cargos/canais podem ficar pendentes e serão diagnosticáveis.'};}
  else if(a==='confirm'){
   const p=s.pending;if(!p)throw userError('Confirmação expirada.');await freshAccess(i,s,p.kind!=='withdraw');ctx.admin=s.admin;
   if(p.kind==='withdraw'){reg.withdrawRegistration(i.guildId,s.eventId,ctx);await reg.reconcileQueue(i.guild,s.eventId,{...ctx,operationId:`int:${i.id}:promote`});}
   else if(p.kind==='state')reg.setRegistrationState(i.guildId,s.eventId,p.status,ctx);
   else if(p.kind==='configure'){if(JSON.stringify(reg.registrationFor(reg.eventById(i.guildId,s.eventId),i.guildId))!==p.expected)throw userError('Inscrições mudaram. Revise a configuração.');reg.configureRegistration(i.guildId,s.eventId,p.values,ctx);}
   else if(p.kind==='draw'){const ids=reg.registrationFor(reg.eventById(i.guildId,s.eventId),i.guildId).drawPreview?.assignments.map(a=>a.userId)||[],eligible=await reg.eligibleMembers(i.guild,ids);await freshAccess(i,s,true);reg.applyDraw(i.guildId,s.eventId,p.previewId,eligible,{...ctx,admin:s.admin});await flushTeams(i.guild);s.notice=reg.eventById(i.guildId,s.eventId).teams.map(t=>`#${t.number}: ${provisioningSummary(t)}`).join(' ');}
   else if(p.kind==='repair')requestRegistrationPost(i.guildId,s.eventId,{repair:true});else throw userError('Confirmação inválida.');s.pending=null;s.page='home';
  }else if(a==='cancel')s.pending=null;
  else if(a==='reconcile'){admin();await reg.reconcileQueue(i.guild,s.eventId,ctx);s.notice='Fila revalidada com os membros atuais do servidor.';}
  else if(a==='publish'){admin();requestRegistrationPost(i.guildId,s.eventId,{renew:true});s.notice='Publicação enfileirada. Só será concluída após resposta do Discord.';}
  else if(a==='repair'){admin();s.pending={kind:'repair',summary:'Autorizar recriação do painel se a mensagem foi comprovadamente apagada? Envios incertos continuam exigindo reconciliação.'};}
  else if(a==='csv'){admin();await i.followUp({files:[new AttachmentBuilder(Buffer.from(reg.registrationCsv(event,i.guildId),'utf8'),{name:'inscricoes.csv'})],flags:MessageFlags.Ephemeral,allowedMentions:{parse:[]}});}
  else if(a==='entry'){admin();s.entryId=i.values[0];}
  else if(a==='pin'||a==='unpin'){admin();const entry=r.entries.find(e=>e.id===s.entryId);if(!entry)throw userError('Selecione uma inscrição.');reg.pinRegistration(i.guildId,s.eventId,entry.userId,a==='unpin'?null:i.values[0],ctx);}
  else if(a==='requestgroup'){const eligible=await reg.eligibleMembers(i.guild,[i.user.id,...i.values]);if([i.user.id,...i.values].some(id=>!eligible.has(id)))throw userError('Convites exigem membros humanos atuais.');await freshAccess(i,s);reg.requestGroup(i.guildId,s.eventId,i.values,ctx);s.page='groups';}
  else if(a==='group')s.groupId=i.values[0];
  else if(['approvegroup','denygroup','consent','decline'].includes(a)){
   const g=r.groups.find(g=>g.id===s.groupId);if(!g)throw userError('Selecione o pedido.');
   if(a==='approvegroup'||a==='denygroup'){admin();const eligible=a==='approvegroup'?await reg.eligibleMembers(i.guild,g.userIds):new Set();await freshAccess(i,s,true);reg.decideGroup(i.guildId,s.eventId,g.id,a==='approvegroup',eligible,{...ctx,admin:s.admin});}
   else reg.consentGroup(i.guildId,s.eventId,g.id,a==='consent',ctx);
  }else if(a==='prev'||a==='next')s.offset=Math.max(0,s.offset+(a==='next'?1:-1));
  else if(['home','list','wait','groups','newgroup'].includes(a)){if(['list','wait'].includes(a))admin();s.page=a;s.offset=0;s.entryId=null;s.groupId=null;}
  else throw userError('Ação inválida.');
  await i.editReply(buildRegistrationPanel(s));
 }catch(error){await privateError(i,error);}finally{if(locked)s.busy=false;}
 return true;
}
