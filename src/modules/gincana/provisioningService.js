import {syncFunctionRoles} from './functionRoles.js';
import {positionCreatedChannel} from './channelPosition.js';
import {ensureTeamCategory} from './setupInfrastructure.js';
import {stateLabel} from './presentation.js';
import {reportCommandError} from '../../services/errorReporter.js';
import {reconcileQueue} from './registrationService.js';
import {getEvent as currentRegistrationEvent} from '../../services/gincanaService.js';
import { AuditLogEvent, ChannelType, PermissionFlagsBits as P } from 'discord.js';
import { readEvents, changeEvents } from '../../services/gincanaStore.js';
import { readGincanaConfig } from '../../services/guildConfig.js';
import { operation } from './operationContext.js';
import { processOutbox } from './outboxService.js';
import { memberDeparted } from './teamService.js';

const access = [P.ViewChannel,P.ReadMessageHistory,P.SendMessages,P.AddReactions,P.AttachFiles];
const botAccess = [...access,P.EmbedLinks,P.ManageChannels];
const safeName = value => value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,55) || 'equipe';
const roleName=team=>(team.gincanaFlowVersion===1?`Equipe ${team.name} °`:`${team.name} · ${team.number}`).slice(0,100);
const channelName=(team,options)=>team.gincanaFlowVersion===1?`💬・${safeName(team.name)}`:`${options.config.teamProvisioning.channelPrefix||''}base-${team.number}-${safeName(team.name)}`.slice(0,100);
const permanent = message => Object.assign(Error(message), {repair:true});
function state(guildId,eventId,teamId) {
  const event=readEvents(guildId).find(e=>e.id===eventId);
  const team=[...(event?.teams||[]),...(event?.deletedTeams||[])].find(t=>t.id===teamId);
  if(!team)throw permanent('Equipe/evento não encontrado.');
  return {event,team,deleted:event.deletedTeams.includes(team)};
}
function save(guildId,eventId,teamId,fn) {
  return operation({type:'team-resource'},()=>changeEvents(guildId,events=>{
    const event=events.find(e=>e.id===eventId),team=[...event.teams,...event.deletedTeams].find(t=>t.id===teamId);
    fn(team);
  }));
}
async function optional(manager,id,missing) {
  if(!id)return null;
  try{return await manager.fetch(id,{force:true});}catch(error){if(Number(error.code)===missing)return null;throw error;}
}
async function member(guild,id) {
  try{return await guild.members.fetch({user:id,force:true});}catch(error){if(Number(error.code)===10007)return null;throw error;}
}
function settings(guild) {
  const config=readGincanaConfig(guild.id),value=config.teamProvisioning||{};
  return {enabled:value.enabled!==false,categoryId:value.categoryId||null,config,
    staffRoleIds:[...new Set([config.adminRoleId,...(value.staffRoleIds||[])].filter(Boolean))],
    staffUserIds:[...new Set([guild.ownerId,config.adminUserId,...(config.presenterIds||[]),guild.members.cache?.has(process.env.OWNER_ID?.trim())?process.env.OWNER_ID.trim():null].filter(Boolean))]};
}
function overwrites(guild,team,deleted,options) {
  const map=new Map();const put=(id,type,allow=[],deny=[])=>map.set(id,{id,type,allow,deny});
  put(guild.id,0,[],[P.ViewChannel]);
  if(team.roleId)put(team.roleId,0,deleted?[]:access,deleted?[P.ViewChannel,P.SendMessages]:[]);
  for(const id of options.staffRoleIds)put(id,0,[...access,P.ManageMessages]);
  for(const id of options.staffUserIds)put(id,1,access);
  put(guild.client.user.id,1,botAccess);
  return [...map.values()];
}
async function preflight(guild,team,options) {
  const me=await guild.members.fetchMe({force:true});
  for(const permission of [P.ManageRoles,P.ManageChannels])if(!me.permissions.has(permission))throw Error('Bot precisa de Gerenciar cargos e Gerenciar canais.');
  if(options.categoryId){const category=await optional(guild.channels,options.categoryId,10003);if(!category||category.type!==ChannelType.GuildCategory)throw Error('Categoria configurada ausente/inválida.');if(!category.permissionsFor(me)?.has([P.ViewChannel,P.ManageChannels]))throw Error('Bot sem acesso à categoria configurada.');}
  for(const id of options.staffRoleIds){const role=await optional(guild.roles,id,10011);if(!role||role.id===guild.id||role.id===team.roleId)throw permanent('Cargo de staff inválido; confira a configuração.');}
  if(process.env.OWNER_ID&&await member(guild,process.env.OWNER_ID.trim()))options.staffUserIds=[...new Set([...options.staffUserIds,process.env.OWNER_ID.trim()])];
  return me;
}
function checkRole(role,me) {
  if(role.managed||role.id===role.guild.id||me.roles.highest.comparePositionTo(role)<=0)throw Error('Cargo da equipe precisa estar abaixo do cargo do bot e não pode ser gerenciado.');
  if(role.permissions.bitfield!==0n)throw permanent('Cargo da equipe contém permissões extras; revise com Reparar.');
}
function marker(guild,item,kind,team) {return `kyota-team:${guild.id}:${item.eventId}:${item.teamId}:${kind}:${team.resources?.[kind+'Generation']||0}`;}
async function reconcileClaim(guild,item,kind,claim) {
  // Names are never ownership evidence. If the response was lost, audit reason + executor + target identify the resource.
  if(!guild.fetchAuditLogs)throw permanent('Criação externa incerta: auditoria indisponível. Não será criado outro recurso.');
  let logs;try{logs=await guild.fetchAuditLogs({type:kind==='role'?AuditLogEvent.RoleCreate:AuditLogEvent.ChannelCreate,limit:100});}catch{throw permanent('Criação externa incerta: conceda Ver registro de auditoria e confirme Reparar.');}
  const matches=logs.entries.filter(entry=>entry.reason===claim.marker&&entry.executorId===guild.client.user.id);
  const existing=[];
  for(const entry of matches.values()){const resource=await optional(kind==='role'?guild.roles:guild.channels,entry.targetId,kind==='role'?10011:10003);if(resource)existing.push(resource);}
  if(existing.length!==1)throw permanent('Criação externa incerta: auditoria não identifica um único recurso. Revisão necessária.');
  return existing[0];
}
async function ensureResource(guild,item,kind,options) {
  let {team}=state(guild.id,item.eventId,item.teamId);
  const idKey=kind==='role'?'roleId':'textChannelId',manager=kind==='role'?guild.roles:guild.channels,missing=kind==='role'?10011:10003;
  if(team[idKey]){
    const existing=await optional(manager,team[idKey],missing);
    if(existing){if(kind==='channel'&&team.resources.channelPositionPending){await positionCreatedChannel(guild,existing);save(guild.id,item.eventId,item.teamId,t=>{t.resources.channelPositionPending=false;});}return existing;}
    if(!item.repair)throw permanent('Recurso registrado foi apagado. Use Reparar com confirmação.');
    save(guild.id,item.eventId,item.teamId,t=>{t[idKey]=null;t.resources[kind+'Claim']=null;t.resources[kind+'Generation']=(t.resources[kind+'Generation']||0)+1;});
    team=state(guild.id,item.eventId,item.teamId).team;
  }
  const claim=team.resources[kind+'Claim'];
  let resource;
  if(claim)resource=await reconcileClaim(guild,item,kind,claim);
  else {
    const stamp={marker:marker(guild,item,kind,team),startedAt:new Date().toISOString()};
    save(guild.id,item.eventId,item.teamId,t=>{t.provisionStatus=kind==='role'?'creating_role':'creating_channel';t.resources[kind+'Claim']=stamp;});
    try {
      resource=kind==='role'
        ? await guild.roles.create({name:roleName(team),color:team.color||'#e85d98',permissions:[],mentionable:false,reason:stamp.marker})
        : await guild.channels.create({name:channelName(team,options),type:ChannelType.GuildText,position:0,parent:options.categoryId,topic:team.gincanaFlowVersion===1?`Conversa da Equipe ${team.name} • Zero Two`:stamp.marker,permissionOverwrites:overwrites(guild,team,false,options),reason:stamp.marker});
    } catch(error) {
      // A known rejected REST request can be retried. Network/5xx outcomes keep the claim for reconciliation.
      if([400,403,404,429].includes(error.status))save(guild.id,item.eventId,item.teamId,t=>{t.resources[kind+'Claim']=null;});
      throw error;
    }
  }
  if(kind==='channel'&&resource.type!==ChannelType.GuildText)throw permanent('Recurso recuperado não é canal de texto.');
  save(guild.id,item.eventId,item.teamId,t=>{t[idKey]=resource.id;t.resources[kind+'Claim']=null;if(kind==='channel')t.resources.channelPositionPending=true;});
  if(kind==='channel'){await positionCreatedChannel(guild,resource);save(guild.id,item.eventId,item.teamId,t=>{t.resources.channelPositionPending=false;});}
  return resource;
}
function policyIssues(guild,team,channel,deleted,options) {
  const issues=[],cache=channel.permissionOverwrites.cache;
  const expected=overwrites(guild,team,deleted,options),authorized=new Set(expected.filter(e=>e.allow.includes(P.ViewChannel)).map(e=>e.id));
  const everyone=cache.get(guild.id),own=cache.get(team.roleId);
  if(!everyone?.deny.has(P.ViewChannel)||everyone.allow.has(P.ViewChannel))issues.push('Privacidade de @everyone divergente.');
  if(!own||(deleted?!own.deny.has(P.ViewChannel):!own.allow.has(access)))issues.push('Permissões do cargo da equipe divergentes.');
  for(const entry of cache.values())if(entry.allow.has(P.ViewChannel)&&!authorized.has(entry.id))issues.push('Há acesso adicional não previsto pela política.');
  for(const e of expected.filter(e=>e.allow.length))if(!cache.get(e.id)?.allow.has(e.allow))issues.push('Acesso do bot/staff divergente.');
  if(channel.parentId!==options.categoryId)issues.push('Categoria divergente.');
  return [...new Set(issues)];
}
function currentDesired(guildId,item,userId) {
  const {team,deleted}=state(guildId,item.eventId,item.teamId);
  return !deleted&&team.members.includes(userId);
}
async function revokeOtherRoles(guild,item,userId) {
  const {event}=state(guild.id,item.eventId,item.teamId),m=await member(guild,userId);if(!m)return;
  for(const t of [...event.teams,...event.deletedTeams])if(t.id!==item.teamId&&t.resources?.managed&&t.roleId){
    if(m.roles.cache.has(t.roleId))await m.roles.remove(t.roleId,'Zero Two: transferência exclusiva entre equipes');
    const previous=await optional(guild.channels,t.textChannelId,10003);
    for(const id of t.resources.managedOverwriteIds||[])if(id===userId&&previous?.permissionOverwrites.cache.has(id))await previous.permissionOverwrites.delete(id,'Zero Two: revogar acesso individual gerido');
    const fresh=await member(guild,userId),oldChannel=fresh&&previous?.permissionsFor(fresh),config=settings(guild);
    if(fresh?.roles.cache.has(t.roleId))throw Error('Revogação do cargo antigo ainda não confirmada.');
    const staff=fresh&&(fresh.permissions.has(P.Administrator)||config.staffUserIds.includes(fresh.id)||config.staffRoleIds.some(id=>fresh.roles.cache.has(id)));
    if(oldChannel?.has(P.ViewChannel)&&!staff)throw permanent('Acesso antigo ainda existe por permissão externa; não concedido acesso ao novo clã.');
  }
}
async function syncMembers(guild,item,role,channel,deleted) {
  let {team}=state(guild.id,item.eventId,item.teamId);
  const ids=new Set([...(team.members||[]),...(team.resources.managedMemberIds||[]),...(item.memberRemoves||[]),...role.members.keys()]);
  for(const id of ids){
    const m=await member(guild,id),desired=currentDesired(guild.id,item,id);
    if(!m){if(desired)throw permanent('Participante saiu do servidor; remova-o da equipe antes de reparar.');continue;}
    if(desired&&m.user.bot)throw permanent('Bots não são participantes elegíveis.');
    if(!deleted&&!item.repair&&desired!==m.roles.cache.has(role.id)&&!(desired?item.memberAdds:item.memberRemoves)?.includes(id))throw permanent('Vínculo divergente fora da operação solicitada; confirme Reparar.');
    if(desired){
      await revokeOtherRoles(guild,item,id);
      if(!m.roles.cache.has(role.id))await m.roles.add(role,'Zero Two: inclusão na equipe');
      if(!currentDesired(guild.id,item,id)){await m.roles.remove(role.id,'Zero Two: vínculo mudou durante sincronização');continue;}
    }else {
      if(m.roles.cache.has(role.id))await m.roles.remove(role,'Zero Two: saída da equipe');
      if(team.resources.managedOverwriteIds?.includes(id)&&channel.permissionOverwrites.cache.has(id))await channel.permissionOverwrites.delete(id,'Zero Two: revogar acesso individual gerido');
    }
    const fresh=await member(guild,id);if(!fresh)continue;
    const can=channel.permissionsFor(fresh),privileged=fresh.permissions.has(P.Administrator)||fresh.id===guild.ownerId;
    if(desired&&(!fresh.roles.cache.has(role.id)||!can?.has([P.ViewChannel,P.ReadMessageHistory,P.SendMessages])))throw Error('Cargo ou acesso do integrante ainda não confirmado.');
    if(!desired&&(!deleted&&can?.has(P.ViewChannel))&&!privileged)throw permanent('Ex-integrante ainda acessa por permissão externa. Revise com Reparar.');
    save(guild.id,item.eventId,item.teamId,t=>{const known=new Set(t.resources.managedMemberIds||[]);if(desired)known.add(id);else known.delete(id);t.resources.managedMemberIds=[...known];});
  }
}
export async function provisionTeam(guild,item) {
  let {team,deleted}=state(guild.id,item.eventId,item.teamId);
  if(item.revision!==team.provisionRevision)return {superseded:true};
  let options=settings(guild);
  if(!deleted&&(!options.enabled||!options.config.enabled))return {waiting:true};
  try {
    if(!deleted&&team.gincanaFlowVersion===1){await ensureTeamCategory(guild);options=settings(guild);}
    if(deleted&&!team.roleId&&!team.textChannelId&&!team.resources?.roleClaim&&!team.resources?.channelClaim){save(guild.id,item.eventId,item.teamId,t=>{t.provisionStatus='archived';t.provisionError=null;});return {};}
    if(!team.resources?.managed){
      if(!item.repair||team.roleId||team.textChannelId)throw permanent('Equipe legada sem propriedade comprovada; confirme Reparar para criar recursos novos.');
      save(guild.id,item.eventId,item.teamId,t=>{t.resources={managed:true,ownerKey:`${item.eventId}:${item.teamId}`};});
    }
    const me=await preflight(guild,team,options);
    let role,channel;
    if(deleted){
      if(!team.roleId&&team.resources?.roleClaim)await ensureResource(guild,item,'role',options);
      if(!team.textChannelId&&team.resources?.channelClaim)await ensureResource(guild,item,'channel',options);
      team=state(guild.id,item.eventId,item.teamId).team;
      role=await optional(guild.roles,team.roleId,10011);channel=await optional(guild.channels,team.textChannelId,10003);
      // Soft-delete never creates or physically deletes resources.
      if(channel)await channel.permissionOverwrites.set(overwrites(guild,{...team,roleId:role?.id||null},true,options),'Zero Two: arquivar acesso da equipe');
      if(role&&channel){checkRole(role,me);await syncMembers(guild,item,role,channel,true);}
      else if(role){for(const id of new Set([...team.members,...(team.resources.managedMemberIds||[]),...role.members.keys()])){const m=await member(guild,id);if(m?.roles.cache.has(role.id))await m.roles.remove(role.id,'Zero Two: arquivar equipe');}}
      save(guild.id,item.eventId,item.teamId,t=>{t.provisionStatus='archived';t.provisionError=null;});return {};
    }
    role=await ensureResource(guild,item,'role',options);
    if(item.repair)await role.edit({permissions:[],mentionable:false,reason:'Zero Two: reparação autorizada do cargo'});
    checkRole(role,me);
    channel=await ensureResource(guild,item,'channel',options);
    team=state(guild.id,item.eventId,item.teamId).team;
    if(item.repair){await channel.permissionOverwrites.set(overwrites(guild,team,false,options),'Zero Two: reparação autorizada de acessos');await channel.setParent(options.categoryId,{lockPermissions:false,reason:'Zero Two: categoria configurada'});}
    const issues=policyIssues(guild,team,channel,false,options);if(issues.length)throw permanent(issues.join(' '));
    save(guild.id,item.eventId,item.teamId,t=>{t.provisionStatus='syncing_members';});
    await syncMembers(guild,item,role,channel,false);
    const latest=state(guild.id,item.eventId,item.teamId);
    if(item.revision!==latest.team.provisionRevision)return {superseded:true};
    if(item.editResource||item.repair){await role.edit({name:roleName(latest.team),color:latest.team.color||'#e85d98',reason:'Zero Two: edição autorizada'});await channel.setName(channelName(latest.team,options),'Zero Two: edição autorizada');}
    save(guild.id,item.eventId,item.teamId,t=>{t.provisionStatus='ready';t.provisionError=null;t.resources.checkedAt=new Date().toISOString();});
    return {};
  }catch(error){
    void reportCommandError(error,{guild,client:guild.client},{command:'gincana',action:'team_sync',operationId:item.operationId||item.key});
    save(guild.id,item.eventId,item.teamId,t=>{t.provisionStatus=error.repair||item.attempts>=5?'repair_required':'error';t.provisionError=error.repair?error.message:'Falha externa: confira permissões, hierarquia, limites e disponibilidade.';});
    if(error.repair)return {repair:true};throw error;
  }
}
export const flushTeams=guild=>{ return syncFunctionRoles(guild).then(() => processOutbox(guild.id,{team_sync:item=>provisionTeam(guild,item)},{limit:50})); };
export function provisioningSummary(team) {
  return team?.provisionStatus==='ready'?'✅ Cargo e canal confirmados; acesso sincronizado.':team?.provisionStatus==='archived'?'✅ Equipe arquivada; recursos preservados.':`⏳ Recursos: ${team?.provisionStatus?stateLabel(team.provisionStatus):'Legado: sem recursos gerenciados'}. Consulte Sincronizar; Reparar exige confirmação.`;
}
export async function diagnoseTeam(guild,eventId,teamId) {
  const {team,deleted}=state(guild.id,eventId,teamId),issues=[],options=settings(guild);
  if(process.env.OWNER_ID&&await member(guild,process.env.OWNER_ID.trim()))options.staffUserIds=[...new Set([...options.staffUserIds,process.env.OWNER_ID.trim()])];
  const role=await optional(guild.roles,team.roleId,10011),channel=await optional(guild.channels,team.textChannelId,10003);
  if(!team.resources?.managed)issues.push('Recursos legados não gerenciados.');
  if(!role)issues.push('Cargo ausente.');if(!channel)issues.push('Canal ausente.');
  if(role){try{checkRole(role,await guild.members.fetchMe({force:true}));}catch{issues.push('Permissões/hierarquia do cargo divergentes.');}}
  if(channel&&role){issues.push(...policyIssues(guild,team,channel,deleted,options));
    for(const id of new Set([...team.members,...(team.resources?.managedMemberIds||[]),...role.members.keys()])){const m=await member(guild,id),wanted=!deleted&&team.members.includes(id);if(wanted&&!m)issues.push('Integrante fora do servidor.');else if(m&&m.roles.cache.has(role.id)!==wanted)issues.push('Vínculo de cargo divergente.');}
  }
  return {teamId,issues:[...new Set(issues)],roleId:team.roleId||null,textChannelId:team.textChannelId||null,status:team.provisionStatus||'legacy',membershipScope:'IDs registrados e cache; sem afirmar censo completo de membros offline.'};
}
export function installTeamListeners(client) {
  const safe=fn=>(...args)=>Promise.resolve().then(()=>fn(...args)).catch(()=>console.error('Gincana: diagnóstico de recursos pendente.'));
  client.on('guildMemberRemove',safe(async m=>{memberDeparted(m.guild.id,m.id);const e=currentRegistrationEvent(m.guild.id);if(e&&!e.emergency?.active)await reconcileQueue(m.guild,e.id,{actorId:m.id,type:'registration-departed'});}));
  const drift=(guild,id,key)=>{for(const event of readEvents(guild.id))for(const team of event.teams)if(team.resources?.managed&&team[key]===id)save(guild.id,event.id,team.id,t=>{t.provisionStatus='repair_required';t.provisionError='Recurso removido manualmente; use Sincronizar e confirme Reparar.';});};
  client.on('roleDelete',safe(role=>drift(role.guild,role.id,'roleId')));
  client.on('channelDelete',safe(channel=>channel.guild&&drift(channel.guild,channel.id,'textChannelId')));
  const changed=async(resource,key)=>{for(const event of readEvents(resource.guild.id))for(const team of event.teams)if(team.provisionStatus==='ready'&&team[key]===resource.id){const report=await diagnoseTeam(resource.guild,event.id,team.id);if(report.issues.length)save(resource.guild.id,event.id,team.id,t=>{t.provisionStatus='repair_required';t.provisionError='Recursos alterados fora do Zero Two. Use Sincronizar para revisar; nenhuma reparação automática.';});}};
  client.on('roleUpdate',safe((old,role)=>changed(role,'roleId')));
  client.on('channelUpdate',safe((old,channel)=>channel.guild&&changed(channel,'textChannelId')));
  client.on('guildMemberUpdate',safe(async(old,m)=>{for(const event of readEvents(m.guild.id))for(const team of event.teams)if(team.resources?.managed&&team.roleId&&old.roles.cache.has(team.roleId)!==m.roles.cache.has(team.roleId)&&m.roles.cache.has(team.roleId)!==team.members.includes(m.id))save(m.guild.id,event.id,team.id,t=>{t.provisionStatus='repair_required';t.provisionError='Vínculo alterado fora do Zero Two. Nenhuma reparação automática.';});}));
}
