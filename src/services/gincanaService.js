import {enqueueRegistration} from '../modules/gincana/registrationState.js';
import {effectivePreviewForUser} from './permissionPreview.js';
import {operationContext,operation as registrationOperation} from '../modules/gincana/operationContext.js';
import { randomUUID } from 'node:crypto';
import { changeEvents, readEvents } from './gincanaStore.js';
import { readGincanaConfig, setGincanaConfig } from './guildConfig.js';
import { userError } from './chatPrompt.js';
export const cleanName = value => value.trim().replace(/^"(.*)"$/, '$1').trim();
export const normalizeName = value => cleanName(value).normalize('NFKC').toLocaleLowerCase('pt-BR');
export const parseUserId = value => {
  const match = /^(?:(\d{17,20})|<@!?(\d{17,20})>)$/.exec(String(value).trim());
  return match?.[1] || match?.[2] || null;
};
function numberTeams(event) {
  let next = Math.max(event.nextTeamNumber || 1, ...event.teams.map(team => (team.number || 0) + 1));
  for (const team of event.teams) if (!Number.isSafeInteger(team.number) || team.number < 1) team.number = next++;
  event.nextTeamNumber = next;
}
export function getEvent(guildId) {
  const events = readEvents(guildId);
  const activeId = readGincanaConfig(guildId).activeEventId;
  let event = events.find(item => item.id === activeId);
  if (!event) {
    const open = events.filter(item => !['finished', 'archived'].includes(item.status));
    if (open.length > 1) throw userError('Há várias gincanas abertas. O dono pode usar zero.gincana evento selecionar <ID>. Edições abertas: ' + open.slice(0, 8).map(item => item.name + ' (' + item.id + ')').join(', '));
    event = open[0] ?? events[0] ?? null;
  }
  if (event && (!event.nextTeamNumber || event.teams.some(team => !team.number))) {
    changeEvents(guildId, stored => { numberTeams(stored.find(item => item.id === event.id)); });
    event = readEvents(guildId).find(item => item.id === event.id);
  }
  return event;
}
export function activateEvent(guildId, eventId) {
  if (!readEvents(guildId).some(event => event.id === eventId)) throw userError('Este evento não existe mais.');
  setGincanaConfig(guildId, { activeEventId: eventId });
  if(readEvents(guildId).some(e=>e.registrationPanel?.enabled))registrationOperation({},()=>changeEvents(guildId,events=>{for(const event of events)enqueueRegistration(event,guildId);}));
}
export function findTeam(event, value) {
  value=String(value??'').trim().replace(/^UID\s*-?\s*(\d+)$/i,'#$1');
  const role=/^<@&(\d{17,20})>$/.exec(value)?.[1]||value;
  const linked=event?.teams.find(t=>t.roleId===role||t.id===value);
  if(linked)return linked;
  const numeric = /^#?\d{1,10}$/.test(value.trim()) ? Number(value.trim().replace('#', '')) : null;
  const numbered = numeric === null ? null : event?.teams.find(item => item.number === numeric);
  const named = event?.teams.find(item => item.id === value || normalizeName(item.name) === normalizeName(value));
  if (numbered && named && numbered.id !== named.id && !value.trim().startsWith('#')) {
    throw userError('Nome e número indicam equipes diferentes. Use #' + numbered.number + ' ou #' + named.number + '.');
  }
  const colors={amarela:'amarelo',vermelha:'vermelho',branca:'branco',preta:'preto',roxa:'roxo'};
  const color=name=>colors[name]||name;
  const aliases=numbered||named?[]:event?.teams.filter(t=>color(normalizeName(t.name))===color(normalizeName(value)))||[];
  const team = numbered || named || (aliases.length===1&&aliases[0]);
  if (!team) throw userError('Equipe não encontrada. Confira o nome completo.');
  return team;
}
function mutate(guildId, eventId, apply) {
  return changeEvents(guildId, events => {
    const event = events.find(item => item.id === eventId);
    if (!event) throw userError('Não há uma gincana criada. Use `zero.gincana criar <nome>`.');
    if(event.emergency?.active&&!operationContext.getStore()?.maintenanceCleanup)throw userError('Gincana em manutenção.');
    if (['finished', 'archived'].includes(event.status)) throw userError('Evento encerrado: somente leitura. Selecione outro em `zero.gincana evento listar`, crie com `zero.gincana evento criar Nome` ou peça a um dono para reabrir.');
    event.scores ??= {};
    return apply(event);
  });
}
export function createTeam(guildId, input, eventId = getEvent(guildId)?.id, maxMembers) {
  const name = cleanName(input);
  if (!name || name.length > 60 || /[\r\n]/.test(name)) throw userError('O nome precisa ter de 1 a 60 caracteres, em uma única linha.');
  return changeEvents(guildId, events => {
    let event = events.find(item => item.id === eventId);
    if (eventId && !event) throw userError('O evento não existe mais. Abra o painel novamente.');
    if (!event) { event = { id: randomUUID(), name: 'Gincana', status: 'preparation', createdAt: new Date().toISOString(), teams: [], scores: {} }; events.push(event); }
    if(event.emergency?.active&&!operationContext.getStore()?.maintenanceCleanup)throw userError('Gincana em manutenção.');
    if (['finished', 'archived'].includes(event.status)) throw userError('Este evento foi encerrado e está somente para leitura. Crie outro com `zero.gincana evento criar Nome` ou selecione um em `zero.gincana evento listar`.');
    const teamLimit = event.gincanaFlowVersion === 1 ? 5 : 25;
    if (event.teams.length >= teamLimit) throw userError('Limite de ' + teamLimit + ' equipes atingido.');
    if (event.teams.some(team => normalizeName(team.name) === normalizeName(name))) throw userError('Já existe uma equipe com esse nome.');
    numberTeams(event);
    const team = { id: randomUUID(), number: event.nextTeamNumber++, name, ...(maxMembers ? {maxMembers} : {}), leaderId: null, members: [], ...(event.gincanaFlowVersion===1?{gincanaFlowVersion:1}:{}) };
    event.teams.push(team);
    return { eventId: event.id, teamId: team.id };
  });
}
export function deleteTeam(guildId, eventId, target) {
  return mutate(guildId, eventId, event => {
    const team = findTeam(event, target);
    event.teams = event.teams.filter(item => item.id !== team.id);
    event.deletedTeams.push({ ...structuredClone(team), deletedAt: new Date().toISOString() });
  });
}
export function updateMember(guildId, eventId, target, action, userId) {
  return mutate(guildId, eventId, event => {
    const team = findTeam(event, target);
    if (action === 'remove') {
      if (!team.members.includes(userId)) throw userError('Essa pessoa não pertence à equipe.');
      team.members = team.members.filter(id => id !== userId);
      if (team.leaderId === userId) team.leaderId = null;
      if (team.viceId === userId) team.viceId = null;
      return;
    }
    if (event.teams.some(item => item.id !== team.id && item.members.includes(userId))) throw userError('Essa pessoa já está em outra equipe deste evento. Remova-a primeiro.');
    if (!team.members.includes(userId)) {
      const limit = team.maxMembers ?? readGincanaConfig(guildId).maxMembersPerTeam ?? 50;
      if (team.members.length >= limit) throw userError('O limite é de ' + limit + ' membros por equipe.');
      team.members.push(userId);
    } else if (action === 'add') throw userError('Essa pessoa já está na equipe.');
    if (action === 'leader') { team.leaderId = userId; if(team.viceId===userId)team.viceId=null; }
    event.scores[userId] ??= 0;
  });
}
export function pointAmount(input) {
  if (!/^\d+$/.test(input) || !Number.isSafeInteger(Number(input)) || Number(input) <= 0) throw userError('A quantidade deve ser um número inteiro maior que zero.');
  return Number(input);
}
export const pointMemberId=(event,target)=>event?.teams.some(t=>t.roleId===target||t.id===target)?null:parseUserId(target);
export function changePoints(guildId, eventId, target, action, amount) {
  amount = pointAmount(String(amount));
  if (!['add', 'remover'].includes(action)) throw userError('Use `add` ou `remover`.');
  return mutate(guildId, eventId, event => {
    if (event.status !== 'running') throw userError('Pontuação só pode mudar durante um evento em andamento.');
    const userId = pointMemberId(event,target);
    let members;
    if (userId) {
      if (!event.teams.some(team => team.members.includes(userId))) throw userError('Essa pessoa não pertence a nenhuma equipe desta gincana.');
      members = [userId];
    } else members = findTeam(event, target).members;
    if (!members.length) throw userError('Esta equipe ainda não tem membros para receber pontos.');
    const values = members.map(id => [id, (event.scores[id] ?? 0) + (action === 'add' ? 1 : -1) * amount]);
    if (values.some(([, value]) => !Number.isSafeInteger(value) || Math.abs(value) > 1_000_000_000_000)) throw userError('A operação ultrapassa o limite seguro de pontos por participante.');
    for (const [id, value] of values) event.scores[id] = value;
    return members.length;
  });
}
export const teamPoints = (event, team) => (team.bonus || 0) + team.members.reduce((sum, id) => sum + (event.scores?.[id] ?? 0), 0);
export const ownTeam = (event, userId) => {const preview=effectivePreviewForUser(userId);return (preview&&['leader','vice','member'].includes(preview.role)?event?.teams.find(t=>t.id===preview.teamId):event?.teams.find(team=>team.members.includes(userId)))??null;};
export function leaveTeam(guildId, eventId, teamId, userId) {
  return updateMember(guildId, eventId, teamId, 'remove', userId);
}
export async function validateMember(guild, value) {
  const id = parseUserId(value);
  if (!id) throw userError('Mencione um membro ou envie um ID Discord válido.');
  const member = await guild.members.fetch(id).catch(error => {
    if (Number(error.code) === 10007) return null;
    throw error;
  });
  if (!member || member.user.bot) throw userError('Escolha uma pessoa que esteja no servidor.');
  return id;
}
