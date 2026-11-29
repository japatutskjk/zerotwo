import { randomUUID } from 'node:crypto';
import { changeEvents, readEvents } from '../../services/gincanaStore.js';
import { getEvent, activateEvent } from '../../services/gincanaService.js';
import { finalSnapshot } from './eventSnapshots.js';
import { operationContext } from './operationContext.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import { userError } from '../../services/chatPrompt.js';
export const statusNames = { preparation: 'Preparação', running: 'Em andamento', paused: 'Pausado', finished: 'Finalizado', archived: 'Arquivado' };
export function createEvent(guildId, name, description = '') {
  name = name.trim().replace(/^"(.*)"$/, '$1');
  if (!name || name.length > 80 || /[\r\n]/.test(name) || description.length > 400) throw userError('Use um nome de 1–80 caracteres e descrição de até 400.');
  const result = changeEvents(guildId, events => {
    if (events.length >= 100) throw userError('Limite de 100 eventos por servidor.');
    const event = { id: randomUUID(), name, description, status: 'preparation', createdAt: new Date().toISOString(), teams: [], scores: {} };
    events.push(event); return event.id;
  });
  activateEvent(guildId, result); return result;
}
export function findEvent(guildId, input) {
  const events = readEvents(guildId);
  const event = events.find(e => e.id === input) || (/^\d+$/.test(input) && events[Number(input) - 1]);
  if (!event) throw userError('Evento não encontrado. Use `zero.gincana evento listar` e o ID ou índice exibido.');
  return event;
}
export function transitionEvent(guildId, eventId, action, owner = false, reason = '') {
  return changeEvents(guildId, events => {
    const event = events.find(e => e.id === eventId);
    if (!event) throw userError('Evento não encontrado.');
    if(event.emergency?.active)throw userError('Gincana em manutenção. Retome pelo painel de automação.');
    const allowed = { iniciar: ['preparation'], pausar: ['running'], retomar: ['paused'], finalizar: ['running', 'paused'], arquivar: ['finished'], reabrir: ['finished', 'archived'] };
    if (!allowed[action]?.includes(event.status)) throw userError('Esta transição não está disponível no estado atual.');
    if(event.gincanaFlowVersion===1&&action==='iniciar'){
      if(event.teams.length!==5||event.teams.some(t=>!t.leaderId||t.provisionStatus!=='ready'||!t.reviewChannelId))throw userError('Prepare as cinco equipes e escolha um líder para cada uma antes de iniciar. Use `zero.gincana` → Equipes.');
      if(event.enrollment.requests.some(r=>r.status==='pending'))throw userError('Avalie ou cancele as solicitações pendentes antes de iniciar. Use `zero.gincana` → Inscrições.');
      if(event.testSetup?.enabled?(readGincanaConfig(guildId).presenterIds||[]).length<1:(new Set((readGincanaConfig(guildId).presenterIds||[]))).size!==5)throw userError('O dono precisa escolher os cinco apresentadores em `zero.gincana apresentadores`.');
    }
    if(event.enrollment&&['iniciar','finalizar','arquivar','reabrir'].includes(action))event.enrollment.open=false;
    if (action === 'reabrir' && !owner) throw userError('Somente o dono do bot ou servidor pode reabrir um evento.');
    if(action==='reabrir'&&(!String(reason).trim()||String(reason).trim().length>400))throw userError('Reabertura exige justificativa de 1–400 caracteres.');
    const now = new Date().toISOString();
    if (action === 'finalizar') {
      event.history ??= [];
      event.history.push(finalSnapshot(event,guildId,{actorId:operationContext.getStore()?.actorId}));
      event.finishedAt = now;
    }
    if(action==='reabrir'){event.revision=(event.history?.at(-1)?.revision||event.history?.length||event.revision||1)+1;(event.reopenHistory??=[]).push({at:now,actorId:operationContext.getStore()?.actorId||null,reason:String(reason).trim(),revision:event.revision});}
    if(event.registration&&['iniciar','finalizar','arquivar','reabrir'].includes(action))event.registration.status='closed';
    event.status = { iniciar: 'running', pausar: 'paused', retomar: 'running', finalizar: 'finished', arquivar: 'archived', reabrir: 'paused' }[action];
    if (action === 'iniciar') event.startedAt = now;
    event.updatedAt = now;
    return { eventId: event.id, name: event.name, status: event.status };
  });
}
export function ensureMutable(event, points = false) {
  if (!event) throw userError('Nenhum evento criado. Um administrador pode criar com `zero.gincana evento criar Nome`.');
  if(event.emergency?.active)throw userError('Gincana em manutenção.');
  if (['finished', 'archived'].includes(event.status)) throw userError('Evento encerrado: somente leitura. Use `zero.gincana evento listar` para selecionar outro ou `zero.gincana evento criar Nome` para criar um novo. Um dono pode reabrir com `zero.gincana evento reabrir`.');
  if (points && event.status !== 'running') throw userError('Pontuação e premiações só são permitidas em evento em andamento.');
}
export function editEvent(guildId,eventId,name,description='') {
  name=name.trim();if(!name||name.length>80||/[\r\n]/.test(name)||description.length>400)throw userError('Nome de 1–80 caracteres e descrição até 400.');
  return changeEvents(guildId,events=>{const event=events.find(e=>e.id===eventId);ensureMutable(event);event.name=name;event.description=description;event.updatedAt=new Date().toISOString();return event.id;});
}
export const currentEvent = getEvent;
export function requireCurrentEvent(guildId, eventId) {
  if (getEvent(guildId)?.id !== eventId) throw userError('O evento corrente mudou durante a operação. Abra o painel ou execute o comando novamente.');
}
