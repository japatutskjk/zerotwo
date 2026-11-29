import {validateNotifications} from './notificationState.js';
import {validateAnnouncementFeedback,validateScheduler} from './schedulerIntegrity.js';
import {validateFiveGincana} from './gincanaFiveIntegrity.js';
import {validateGameDelivery} from './gameDeliveryState.js';
import {validateMissionEngine} from './missionIntegrity.js';
import {validateRegistration} from './registrationIntegrity.js';
import {validateRecognition} from './recognitionIntegrity.js';
import {snapshotHash} from './snapshotIntegrity.js';
import { createHash } from 'node:crypto';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function ledgerHash(tx) { const { hash: ignored, ...body } = tx; return hash(body); }
export function validateEvents(events, previous = [], guildId = '') {
  if (!Array.isArray(events)) throw Error('Eventos devem ser uma lista.');
  const ids = new Set(),resourceIds=new Set(),boardMessages=new Set();
  for (const event of events) {
    if (typeof event.id !== 'string' || ids.has(event.id)) throw Error('ID de evento inválido/duplicado.'); ids.add(event.id);
    for(const record of event.history||[])if(record.checksum&&snapshotHash(record)!==record.checksum)throw Error('Snapshot final inconsistente.');
    const old = previous.find(e => e.id === event.id), teams = [...event.teams, ...(event.deletedTeams || [])], teamIds = new Set(), numbers = new Set(), members = new Set();
    if (event.teams.length > 25) throw Error('Mais de 25 equipes ativas.');
    for (const team of teams) {
      if (typeof team.id !== 'string' || teamIds.has(team.id) || !Number.isSafeInteger(team.number) || team.number < 1 || numbers.has(team.number)) throw Error('Equipe com ID/número duplicado ou inválido.');
      teamIds.add(team.id); numbers.add(team.number);
      if (team.members.length > 50 || typeof team.name !== 'string' || !team.name.trim() || team.name.length > 60) throw Error('Nome/capacidade de equipe inválidos.');
      if (!Number.isSafeInteger(team.bonus || 0) || Math.abs(team.bonus || 0) > 1e12) throw Error('Bônus fora do limite.');
      if (event.teams.includes(team)) for (const member of team.members) { if (typeof member !== 'string' || members.has(member)) throw Error('Integrante duplicado ou ID não textual.'); members.add(member); }
      if (team.leaderId && !team.members.includes(team.leaderId)) throw Error('Líder fora da equipe.');
      if (team.viceId && !team.members.includes(team.viceId)) throw Error('Vice fora da equipe.');
      if(team.viceId&&team.viceId===team.leaderId)throw Error('Líder e vice devem ser pessoas diferentes.');
      for (const key of ['roleId','textChannelId','reviewChannelId']) if (team[key] != null && typeof team[key] !== 'string') throw Error('Referência Discord deve ser string.');
      for(const key of ['roleId','textChannelId','reviewChannelId'])if(team[key]){const resource=`${key}:${team[key]}`;if(resourceIds.has(resource))throw Error('Recurso Discord vinculado a duas equipes/edições.');resourceIds.add(resource);}
      if(team.resources?.managed&&team.resources.ownerKey!==`${event.id}:${team.id}`)throw Error('Propriedade do recurso fora do escopo.');
      const total = team.members.reduce((sum,id)=>sum+(event.scores?.[id]||0), team.bonus || 0); if (!Number.isSafeInteger(total)) throw Error('Total de equipe inseguro.');
    }
    if(old)for(const prior of [...old.teams,...(old.deletedTeams||[])]){const current=teams.find(t=>t.id===prior.id);if(!current||(Number.isSafeInteger(prior.number)&&current.number!==prior.number))throw Error('Preserve tombstones, IDs e números fixos das equipes.');}
    validateRecognition(event,old,guildId);validateScheduler(event,old,guildId);validateAnnouncementFeedback(event);validateRegistration(event,old);validateMissionEngine(event,old,guildId);validateFiveGincana(event);validateGameDelivery(event,old,guildId);validateNotifications(event,old);
    for (const value of Object.values(event.scores || {})) if (!Number.isSafeInteger(value) || Math.abs(value) > 1e12) throw Error('Saldo individual fora do limite.');
    for (const key of ['transactions','history']) if (old?.[key]) for (let i=0;i<old[key].length;i++) if (JSON.stringify(old[key][i]) !== JSON.stringify(event[key]?.[i])) throw Error(`${key} é append-only.`);
    if (old?.legacyBaseline && JSON.stringify(old.legacyBaseline)!==JSON.stringify(event.legacyBaseline)) throw Error('Baseline legado é imutável.');
    const txIds = new Set(); let previousHash = null;
    for (const tx of event.transactions || []) {
      if (txIds.has(tx.id)) throw Error('Transação duplicada.'); txIds.add(tx.id);
      if (tx.hash) { if (tx.previousHash!==previousHash || ledgerHash(tx)!==tx.hash || tx.guildId!==guildId || tx.eventId!==event.id) throw Error('Cadeia de ledger inconsistente.'); previousHash=tx.hash; }
    }
    const last=(event.transactions||[]).filter(tx=>tx.hash).at(-1);
    if(old?.scoreboard&&!event.scoreboard)throw Error('Preserve o vínculo e histórico do placar.');
    if(event.scoreboard){const b=event.scoreboard;if(typeof b.channelId!=='string'||!Number.isSafeInteger(b.renderedVersion)||b.renderedVersion< -1||!Number.isSafeInteger(b.desiredVersion)||b.desiredVersion<0)throw Error('Metadados do placar inválidos.');
     if(old?.scoreboard&&(b.renderedVersion<(old.scoreboard.renderedVersion??-1)))throw Error('Versão renderizada regressiva.');
     if(b.renderedVersion>(event.version||0)||b.desiredVersion>(event.version||0))throw Error('Versão de placar à frente do evento.');
     if(b.messageId){if(typeof b.messageId!=='string'||boardMessages.has(b.messageId))throw Error('Mensagem de placar duplicada/inválida.');boardMessages.add(b.messageId);}
     if(b.snapshot&&(b.snapshot.id!==event.id||Object.values(b.snapshot.scores||{}).some(n=>!Number.isSafeInteger(n)||Math.abs(n)>1e12)))throw Error('Snapshot público do placar inválido.');
    }
    if((event.outbox||[]).filter(e=>e.type==='scoreboard_render').length>1)throw Error('Fila duplicada de placar por evento.');
    for(const [missionId,map]of Object.entries(event.representatives||{})){
      if(!event.missions.some(m=>m.id===missionId))throw Error('Representação com missão órfã.');
      for(const [teamId,rep]of Object.entries(map)){const team=teams.find(t=>t.id===teamId);if(!team||(!rep.revokedAt&&!event.teams.find(t=>t.id===teamId)?.members.includes(rep.userId)))throw Error('Representação com vínculo inválido.');}
    }
    for(const request of event.leadershipRequests||[])if(!teams.some(t=>t.id===request.teamId)||!['pending','approved','denied'].includes(request.status))throw Error('Solicitação de liderança inválida.');
    for(const submission of event.leadershipSubmissions||[])if(!teams.some(t=>t.id===submission.teamId)||!event.missions.some(m=>m.id===submission.missionId))throw Error('Entrega de liderança com referência órfã.');
    if(last?.after)for(const [key,value]of Object.entries(last.after))if(JSON.stringify(event[key])!==JSON.stringify(value))throw Error('Estado atual diverge do último lançamento do ledger.');
    const effects=new Set();for(const effect of event.outbox||[]){if(effects.has(effect.key))throw Error('Efeito de outbox duplicado.');effects.add(effect.key);if(effect.eventId!==event.id||effect.guildId!==guildId)throw Error('Outbox fora do escopo.');}
    if (old && (event.version || 0)<(old.version || 0)) throw Error('Versão regressiva.');
  }
  for(const old of previous)if(!ids.has(old.id))throw Error('Não remover fisicamente eventos existentes.');
}
