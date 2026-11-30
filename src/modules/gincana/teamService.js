import * as legacy from '../../services/gincanaService.js';
import { changeEvents, readEvents } from '../../services/gincanaStore.js';
import { operation, operationContext } from './operationContext.js';
import { userError } from '../../services/chatPrompt.js';
import { readGincanaConfig } from '../../services/guildConfig.js';

// Preserve the synchronous domain API. Only explicit bot operations enqueue Discord work.
const managed = fn => operation({ ...operationContext.getStore(), provisioning: true }, fn);
export const createTeam = (...args) => managed(() => {
  if(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(args[1]))throw userError('Nome contém caracteres de controle não permitidos.');
  return legacy.createTeam(...args);
});
export const updateMember = (guildId,eventId,target,action,userId) => managed(() => {
  if(action!=='remove'){
    const event=readEvents(guildId).find(e=>e.id===eventId),team=legacy.findTeam(event,target);
    assertTransfer(event,userId,team.id);
    if(!team.members.includes(userId)&&team.members.length>=(team.maxMembers??capacity(guildId)))throw userError('A equipe atingiu o limite configurado de integrantes.');
  }
  return legacy.updateMember(guildId,eventId,target,action,userId);
});
function assertTransfer(event,userId,teamId){if(event?.transferLocked&&event.lastTeamIds?.[userId]&&event.lastTeamIds[userId]!==teamId){const c=operationContext.getStore()||{};if(!c.reasonPrivate||!String(c.reason||'').trim()||c.reason.length>400)throw userError('Transferência após sorteio oficial exige justificativa privada da staff. Use transferir.');}}
const capacity=guildId=>Math.min(50,Math.max(1,readGincanaConfig(guildId).maxMembersPerTeam||50));
export const deleteTeam = (...args) => managed(() => legacy.deleteTeam(...args));
export const leaveTeam = (...args) => managed(() => legacy.leaveTeam(...args));
function mutate(guildId, eventId, fn) {
  return managed(() => changeEvents(guildId, events => {
    const event = events.find(e => e.id === eventId);
    if (!event || ['finished', 'archived'].includes(event.status)) throw userError('Evento indisponível para editar equipes.');
    if(event.emergency?.active)throw userError('Gincana em manutenção.');return fn(event);
  }));
}
export const teamFingerprint = team => JSON.stringify({id:team.id,name:team.name,members:team.members,bonus:team.bonus||0,roleId:team.roleId||null,textChannelId:team.textChannelId||null,deletedAt:team.deletedAt||null});
export function transferMember(guildId, eventId, source, userId, destination) {
  return mutate(guildId, eventId, event => {
    const from = legacy.findTeam(event, source), to = legacy.findTeam(event, destination);
    if (from.id === to.id || !from.members.includes(userId)) throw userError('Confira a equipe de origem e o integrante.');
    if (to.members.length >= (to.maxMembers??capacity(guildId))) throw userError('O destino atingiu o limite configurado de integrantes (máximo 50).');
    assertTransfer(event,userId,to.id);
    from.members = from.members.filter(id => id !== userId);
    if (from.leaderId === userId) from.leaderId = null;
    if (from.viceId === userId) from.viceId = null;
    to.members.push(userId);
    return { fromId: from.id, toId: to.id, userId };
  });
}
export function editTeam(guildId, eventId, target, {name, color, description}) {
  return mutate(guildId, eventId, event => {
    const team = legacy.findTeam(event, target), clean = legacy.cleanName(name);
    if (!clean || clean.length > 60 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(clean)) throw userError('Nome inválido: use 1 a 60 caracteres em uma linha.');
    if (event.teams.some(t => t.id !== team.id && legacy.normalizeName(t.name) === legacy.normalizeName(clean))) throw userError('Já existe uma equipe com esse nome.');
    if (!/^#[0-9a-f]{6}$/i.test(color || '')) throw userError('Use uma cor hexadecimal, por exemplo #e85d98.');
    if ((description || '').length > 400) throw userError('Descrição limitada a 400 caracteres.');
    Object.assign(team, {name:clean,color,description:description||''});
  });
}
export function restoreTeam(guildId, eventId, target) {
  return mutate(guildId, eventId, event => {
    const team = event.deletedTeams.find(t => t.id === target || String(t.number) === String(target).replace(/^#/, ''));
    if (!team) throw userError('Equipe arquivada não encontrada. Use seu número fixo ou ID.');
    if (event.teams.length >= (event.gincanaFlowVersion === 1 ? 5 : 25) || event.teams.some(t => legacy.normalizeName(t.name) === legacy.normalizeName(team.name))) throw userError('Limite ou nome duplicado impede restauração.');
    event.deletedTeams = event.deletedTeams.filter(t => t.id !== team.id);
    // Historical members stay in the tombstone ledger; restoration requires explicit new enrollment.
    const restored = {...team, members:[],leaderId:null,viceId:null,restoredAt:new Date().toISOString()};
    delete restored.deletedAt;
    event.teams.push(restored);
    return team.id;
  });
}
export function requestRepair(guildId, eventId, teamId) {
  return managed(() => changeEvents(guildId, events => {
    const event = events.find(e => e.id === eventId);
    const team = [...(event?.teams||[]),...(event?.deletedTeams||[])].find(t => t.id === teamId);
    if (!team) throw userError('Equipe não encontrada.');
    // A new explicit revision is the durable authorization to reconcile manual drift.
    team.repairRevision = (team.repairRevision || 0) + 1;
  }));
}
export function memberDeparted(guildId, userId) {
  for (const event of readEvents(guildId)) {
    if (['finished','archived'].includes(event.status)) continue;
    const team = event.teams.find(t => t.members.includes(userId));
    if (team) operation({type:'member-departed',actorId:userId,maintenanceCleanup:true}, () => updateMember(guildId,event.id,team.id,'remove',userId));
    if(event.registration?.entries.some(r=>r.userId===userId&&['registered','waitlisted'].includes(r.status)))operation({type:'registration-member-departed',actorId:userId},()=>changeEvents(guildId,events=>{const e=events.find(e=>e.id===event.id);for(const r of e.registration.entries)if(r.userId===userId&&['registered','waitlisted'].includes(r.status)){r.status='ineligible';r.reviewedAt=new Date().toISOString();}}));
  }
}
