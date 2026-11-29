import { changeEvents } from '../../services/gincanaStore.js';
import { findTeam, pointAmount } from '../../services/gincanaService.js';
import { ensureMutable } from './eventService.js';
import { operation, operationContext } from './operationContext.js';
import { userError } from '../../services/chatPrompt.js';
import { validateMissionWindow } from './dateValidation.js';
export function mission(event, input) {
  const found = event?.missions.find(m => m.id === input || m.number === Number(input));
  if (!found) throw userError('Missão não encontrada.');
  return found;
}
export function createMission(guildId, eventId, title, points, description = '', winnerLimit = null, opensAt = null, closesAt = null) {
  points = pointAmount(String(points)); title = title.trim();
  if (!title || title.length > 80 || /[\r\n]/.test(title) || description.length > 400 || points > 1e12) throw userError('Título até 80 caracteres, descrição até 400 e pontos até 1 trilhão.');
  if (winnerLimit !== null && (!Number.isInteger(winnerLimit) || winnerLimit < 1 || winnerLimit > 25)) throw userError('Limite de vencedores: 1 a 25.');
  validateMissionWindow(opensAt, closesAt);
  return changeEvents(guildId, events => {
    const event = events.find(e => e.id === eventId); ensureMutable(event);
    if (event.missions.length >= 100) throw userError('Limite de 100 missões por evento.');
    const item = { id: String(event.nextMissionNumber), number: event.nextMissionNumber++, title, description, points, status: 'draft', winnerLimit, opensAt, closesAt, awards: [] };
    event.missions.push(item); return item.id;
  });
}
export function updateMission(guildId, eventId, id, action, target, context) {
  context = context || operationContext.getStore() || {};
  return operation(context, () => changeEvents(guildId, events => {
    const event = events.find(e => e.id === eventId); ensureMutable(event, action === 'premiar' || action === 'corrigir');
    const item = mission(event, id);
    if(item.engineVersion)throw userError('Use o painel de missões para avaliar, confirmar resultado ou corrigir o prêmio deste modelo.');
    if (action === 'premiar') {
      if (item.status !== 'open') throw userError('A missão precisa estar aberta.');
      if ((item.opensAt && Date.now() < Date.parse(item.opensAt)) || (item.closesAt && Date.now() >= Date.parse(item.closesAt))) throw userError('A missão está fora do período permitido.');
      const team = findTeam(event, target);
      if (item.awards.some(a => a.teamId === team.id)) throw userError('Esta equipe já recebeu o prêmio desta missão.');
      if (item.winnerLimit && item.awards.length >= item.winnerLimit) throw userError('O limite de equipes vencedoras já foi atingido.');
      if (Math.abs((team.bonus || 0) + item.points) > 1e12) throw userError('Bônus ultrapassa o limite.');
      team.bonus = (team.bonus || 0) + item.points;
      item.awards.push({ teamId: team.id, points: item.points, at: new Date().toISOString(), operationId: context.operationId });
    } else if (action === 'corrigir') {
      const team=findTeam(event,target.teamId),amount=Number(target.amount);
      if(!/^\d+$/.test(String(target.amount))||!Number.isSafeInteger(amount)||amount<0||amount>1e12)throw userError('Novo prêmio deve ser inteiro entre 0 e 1 trilhão.');
      const award=item.awards.find(a=>a.teamId===team.id);if(!award)throw userError('Esta equipe ainda não recebeu prêmio desta missão.');
      if(target.expected!==undefined && JSON.stringify({points:award.points,reversedAt:award.reversedAt||null})!==target.expected)throw userError('O prêmio mudou. Refaça a confirmação.');
      const previous=award.reversedAt?0:award.points;
      if(Math.abs((team.bonus||0)+amount-previous)>1e12)throw userError('Correção ultrapassa o limite de bônus.');
      team.bonus=(team.bonus||0)+amount-previous;
      award.corrections??=[];award.corrections.push({before:previous,after:amount,at:new Date().toISOString(),actorId:context.actorId,operationId:context.operationId});
      award.points=amount;award.reversedAt=null;
    } else {
      const allowed = { abrir: ['draft'], encerrar: ['open'], cancelar: ['draft', 'open', 'closed'] };
      if (!allowed[action]?.includes(item.status)) throw userError('Esta transição de missão não está disponível.');
      item.status = { abrir: 'open', encerrar: 'closed', cancelar: 'cancelled' }[action];
    }
    return item.id;
  }));
}
export function editMission(guildId, eventId, id, fields) {
  const points = pointAmount(String(fields.points));
  const title = fields.title.trim();
  if (!title || title.length > 80 || /[\r\n]/.test(title) || fields.description.length > 400 || points > 1e12) throw userError('Título/descrição/pontos inválidos.');
  if (fields.winnerLimit !== null && (!Number.isInteger(fields.winnerLimit) || fields.winnerLimit < 1 || fields.winnerLimit > 25)) throw userError('Limite de vencedores: 1 a 25.');
  validateMissionWindow(fields.opensAt, fields.closesAt);
  return changeEvents(guildId, events => {
    const event = events.find(e => e.id === eventId); ensureMutable(event);
    const item = mission(event, id);
    if(item.engineVersion)throw userError('Edite o modelo pelo painel privado de missões.');
    if (item.awards.length || ['closed', 'cancelled'].includes(item.status)) throw userError('Missão premiada/encerrada não pode ser editada.');
    const allowed=['description','winnerLimit','opensAt','closesAt','rules'];if(fields.rules!==undefined&&(typeof fields.rules!=='string'||fields.rules.length>400))throw userError('Regras devem ter até 400 caracteres.');const patch=Object.fromEntries(allowed.filter(k=>Object.hasOwn(fields,k)).map(k=>[k,fields[k]]));Object.assign(item,patch,{title,points});return item.id;
  });
}
