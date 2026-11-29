import {can} from './capabilities.js';
import {randomUUID} from 'node:crypto';
import {missionWrite, missionIn, requireMissionStaff, awardMission} from './missionDomain.js';
import {findTeam} from '../../services/gincanaService.js';
import {liveMission, liveOpen} from './liveState.js';
import {userError} from '../../services/chatPrompt.js';

export const ARENA_GAMES = Object.freeze({
  quem: {name: 'Quem sou eu?', rules: 'Staff fornece pistas sucessivas. Representante tenta identificar o personagem; staff registra acertos e tentativas.'},
  mimica: {name: 'Mímica', rules: 'Staff apresenta o tema privadamente ao representante. Equipe tenta adivinhar; arbitragem humana, sem reconhecimento de áudio/vídeo.'},
  quiz: {name: 'Quiz relâmpago em call', rules: 'Staff faz as perguntas oralmente e arbitra respostas, ordem e tentativas. Este modo não usa gabarito automático.'},
  stop: {name: 'Stop verbal', rules: 'Staff anuncia letra/categoria e arbitra respostas válidas e tempo. Não há reconhecimento automático de fala.'},
});
const clean = (s, max = 400) => {s = String(s || '').trim(); if (!s || s.length > max || /[\u0000-\u001f]/.test(s)) throw userError(`Texto obrigatório de 1–${max} caracteres em uma linha.`); return s;};
const integer = (v, lo, hi) => {if (!Number.isSafeInteger(v) || v < lo || v > hi) throw userError(`Número inteiro entre ${lo} e ${hi}.`); return v;};
export const liveIn = (e, id, type) => {const m = missionIn(e, id); if (!liveMission(m) || (type && m.type !== type)) throw userError('Escolha uma missão de Voz/Arena.'); return m;};
const write = (gid, eid, ctx, fn) => {requireMissionStaff(ctx); return missionWrite(gid, eid, {...ctx, now: ctx.now ?? Date.now(), type: 'live-' + (ctx.action || 'update'), reasonPrivate: true}, fn);};
function voicePolicy(p = {}, myroth = false) {
  const channelIds = [...new Set(p.channelIds || [])];
  if (!channelIds.length || channelIds.length > 10 || channelIds.some(id => !/^\d{17,20}$/.test(id))) throw userError('Selecione 1–10 IDs de canais de voz deste servidor.');
  return {channelIds, minMembers: myroth ? 5 : integer(p.minMembers ?? 5, 1, 50), durationMs: (myroth ? 20 : integer(p.minutes ?? 20, 1, 240)) * 60000, points: 10};
}
export function createLiveMission(gid, eid, type, title, policy, ctx) {
  title = clean(title, 80); if (!['voice', 'arena'].includes(type)) throw userError('Tipo de competição inválido.');
  return write(gid, eid, {...ctx, action: 'create'}, e => {
    if (e.missions.length >= 100) throw userError('Limite de 100 missões.');
    const planNumber = policy?.myroth ? (type === 'voice' ? 1 : 5) : null;
    const plan = planNumber && e.edition?.template === 'myroth' && e.edition.phasePlans?.find(p => p.number === planNumber);
    if (planNumber && (!ctx.confirmed || !plan || e.missions.some(m => m.planNumber === planNumber))) throw userError('Plano Myroth ausente, já ativado ou não confirmado.');
    const number = e.nextMissionNumber++, m = {id: String(number), number, engineVersion: 2, type, title, description: '', rules: type === 'voice' ? 'Intervalo contínuo efetivamente observado; bônus fixo por clã, sem áudio.' : 'Arbitragem humana registrada; quatro representantes e uma substituição antes do início.', status: 'draft', opensAt: null, closesAt: null, points: 10, placements: type === 'arena' ? [40, 30, 20, 10] : null, winnerLimit: null, awards: [], result: null};
    if (plan) Object.assign(m, {planNumber, title: plan.name, opensAt: `${plan.date}T22:00:00.000Z`, closesAt: new Date(`${plan.date}T23:59:00-03:00`).toISOString()});
    if (type === 'voice') m.voice = {policy: voicePolicy(policy, !!plan), windows: {}, evidence: [], reviews: []};
    else m.arena = {representatives: {}, invalid: {}, substitutions: {}, history: [], rounds: [], representativeCount: 4, substitutionLimit: 1};
    e.missions.push(m); return m.id;
  });
}
export function configurePresence(gid, eid, id, policy, ctx) {
  return write(gid, eid, {...ctx, action: 'presence-config'}, e => {const m = liveIn(e, id, 'voice'); if (m.status !== 'draft') throw userError('Configure a presença no rascunho.'); m.voice.policy = voicePolicy(policy, m.planNumber === 1);});
}
export function transitionLive(gid, eid, id, action, ctx) {
  return write(gid, eid, {...ctx, action}, e => {
    const m = liveIn(e, id), now = ctx.now ?? Date.now();
    const allowed = {abrir: ['draft'], pausar: ['open'], retomar: ['paused'], encerrar: ['open', 'paused'], cancelar: ['draft', 'open', 'paused', 'closed']};
    if (!allowed[action]?.includes(m.status) || m.result) throw userError('Transição indisponível.');
    if (['abrir', 'retomar'].includes(action) && (e.status !== 'running' || (m.opensAt && now < Date.parse(m.opensAt)) || (m.closesAt && now >= Date.parse(m.closesAt)))) throw userError('Edição/janela fora do período de competição.');
    if (m.type === 'arena' && action === 'abrir') {
      const entries = Object.entries(m.arena.representatives);
      if (entries.length < 2 || entries.some(([tid, ids]) => !validRepresentatives(e, tid, ids, 4))) throw userError('Arena exige pelo menos dois clãs, cada um com quatro representantes elegíveis.');
      m.arena.startedAt = now;
    }
    if (action === 'encerrar' && m.type === 'arena' && m.arena.rounds.some(r => r.status === 'open')) throw userError('Arbitre a rodada pendente antes de encerrar.');
    if (m.type === 'arena' && action === 'retomar') {m.arena.clockReview = null; m.arena.runtime = null;}
    m.status = {abrir: 'open', pausar: 'paused', retomar: 'open', encerrar: 'closed', cancelar: 'cancelled'}[action];
    if (action === 'cancelar' && m.type === 'arena') for (const r of m.arena.rounds.filter(r => r.status === 'open')) {r.status = 'cancelled'; r.runningSince = null;}
    return m.id;
  });
}
function validRepresentatives(e, tid, ids, count) {const t = e.teams.find(t => t.id === tid); return t && ids.length === count && new Set(ids).size === count && ids.every(id => t.members.includes(id));}
export function setArenaRepresentatives(gid, eid, id, teamId, ids, ctx) {
  return missionWrite(gid, eid, {...ctx, type: 'live-representatives', now: ctx.now ?? Date.now(), reasonPrivate: true}, (e, config) => {
    const m = liveIn(e, id, 'arena'), a = m.arena, team = findTeam(e, teamId); ids = [...ids];
    if (m.status !== 'draft' || a.startedAt || !validRepresentatives(e, team.id, ids, 4)) throw userError('Defina quatro membros distintos do clã antes do início.');
    const prior = a.representatives[team.id];
    if (!ctx.admin && (prior || !can({action:'representative.assign',event:e,team,userId:ctx.actorId,config,mission:m,now:ctx.now ?? Date.now()}))) throw userError('Representantes: staff ou liderança habilitada no próprio clã, inscrição inicial apenas.');
    if (prior) {
      const removed = prior.filter(id => !ids.includes(id)), added = ids.filter(id => !prior.includes(id));
      if (!removed.length && !added.length) return;
      if (removed.length !== 1 || added.length !== 1 || (a.substitutions[team.id] || 0) >= 1) throw userError('Permitida uma única substituição de um representante, antes do início.');
      clean(ctx.reason); a.substitutions[team.id] = 1;
    }
    a.representatives[team.id] = ids; delete a.invalid[team.id];
    a.history.push({kind: prior ? 'substitution' : 'representatives', teamId: team.id, before: prior || [], after: ids, actorId: ctx.actorId, reason: ctx.reason || null, at: ctx.now ?? Date.now()});
  });
}
export function openArenaRound(gid, eid, id, spec, ctx) {
  return write(gid, eid, {...ctx, action: 'round-open'}, e => {
    const m = liveIn(e, id, 'arena'), a = m.arena, now = ctx.now ?? Date.now();
    if (!liveOpen(e, m, now) || Object.keys(a.invalid).length || a.rounds.some(r => r.status === 'open')) throw userError('Retome a Arena e resolva representantes/rodada pendente.');
    if (!ARENA_GAMES[spec.game] || a.rounds.length >= 100) throw userError('Jogo inválido ou limite de 100 rodadas.');
    const durationMs = integer(spec.seconds ?? 60, 10, 1800) * 1000, attempts = integer(spec.attempts ?? 3, 1, 20);
    const turns = Object.entries(a.representatives).map(([tid, ids]) => {const uid = spec.turns?.[tid] || ids[a.rounds.length % ids.length]; if (!ids.includes(uid)) throw userError('Turno exige representante inscrito.'); return [tid, uid];});
    const round = {id: randomUUID(), number: a.rounds.length + 1, game: spec.game, prompt: clean(spec.prompt), rules: ARENA_GAMES[spec.game].rules, attempts, durationMs, remainingMs: durationMs, runningSince: now, startedAt: now, status: 'open', turns: Object.fromEntries(turns), rulings: [], scoreLimit: integer(spec.scoreLimit ?? 100, 1, 1000), createdBy: ctx.actorId};
    if (a.runtime) a.runtime.lastObservedAt = now;
    a.rounds.push(round); return round.id;
  });
}
export const roundRemaining = (r, now) => Math.max(0, r.remainingMs - (r.runningSince == null ? 0 : Math.max(0, now - r.runningSince)));
export function arbitrateArenaRound(gid, eid, id, roundId, scores, reason, ctx, {cancel = false} = {}) {
  reason = clean(reason);
  return write(gid, eid, {...ctx, action: 'round-arbitrate', reason}, e => {
    const m = liveIn(e, id, 'arena'), a = m.arena, r = a.rounds.find(r => r.id === roundId), now = ctx.now ?? Date.now();
    if (!liveOpen(e, m, now) || !r || r.status !== 'open') throw userError('Rodada não está aberta em Arena ativa.');
    if (!cancel && Object.keys(a.invalid).length) throw userError('Representantes perderam elegibilidade; cancele a rodada, sem premiar.');
    const tids = Object.keys(a.representatives);
    if (!cancel && (Object.keys(scores).length !== tids.length || tids.some(tid => !scores[tid]))) throw userError('Informe todos os clãs da rodada.');
    const rulings = cancel ? [] : tids.map(tid => ({teamId: tid, score: integer(scores[tid].score, 0, r.scoreLimit), attempts: integer(scores[tid].attempts, 0, r.attempts), representativeId: r.turns[tid]}));
    if (rulings.some(v => v.score > 0 && v.attempts === 0)) throw userError('Acerto exige tentativa registrada.');
    r.remainingMs = roundRemaining(r, now); r.runningSince = null; r.status = cancel ? 'cancelled' : 'closed'; r.closedAt = now;
    r.rulings = rulings; r.arbitration = {actorId: ctx.actorId, reason, operationId: ctx.operationId, at: now, late: r.remainingMs === 0};
    a.history.push({kind: r.status, roundId, at: now, actorId: ctx.actorId});
  });
}
export function arenaTotals(m) {
  const totals = Object.fromEntries(Object.keys(m.arena.representatives).map(tid => [tid, 0]));
  for (const r of m.arena.rounds.filter(r => r.status === 'closed')) for (const v of r.rulings) totals[v.teamId] += v.score;
  return totals;
}
export function settleArena(gid, eid, id, ctx, {tieOrder = [], reason = ''} = {}) {
  return write(gid, eid, {...ctx, action: 'result', reason}, e => {
    const m = liveIn(e, id, 'arena');
    if (e.status !== 'running' || m.status !== 'closed' || m.result || !m.arena.rounds.some(r => r.status === 'closed') || Object.keys(m.arena.invalid).length) throw userError('Encerre a Arena com rodadas arbitradas e representantes elegíveis antes de confirmar resultados.');
    let rows = Object.entries(arenaTotals(m)).map(([teamId, score]) => ({teamId, score})).sort((a, b) => b.score - a.score);
    if (rows.some((r, i) => i && r.score === rows[i - 1].score)) {
      clean(reason); if (tieOrder.length !== rows.length || new Set(tieOrder).size !== rows.length || rows.some(r => !tieOrder.includes(r.teamId))) throw userError('Empate exige ordem completa e justificativa privada da arbitragem.');
      rows.sort((a, b) => b.score - a.score || tieOrder.indexOf(a.teamId) - tieOrder.indexOf(b.teamId));
    }
    const now = ctx.now ?? Date.now(), placements = rows.map((r, i) => ({...r, place: i + 1, points: m.placements[i] || 0}));
    for (const r of placements) awardMission(e, m, r.teamId, r.points, ctx, {stageId: 'arena', now});
    m.result = {id: randomUUID(), at: new Date(now).toISOString(), actorId: ctx.actorId, placements, criterion: 'human_round_scores_then_justified_tiebreak', reason}; return m.result.id;
  });
}
export function validatePresence(gid, eid, id, teamId, review, ctx) {
  const reason = clean(review.reason), startAt = Date.parse(review.startAt), endAt = Date.parse(review.endAt), now = ctx.now ?? Date.now();
  return write(gid, eid, {...ctx, action: 'presence-review', reason}, e => {
    const m = liveIn(e, id, 'voice'), team = findTeam(e, teamId), proof = m.voice.evidence.find(v => v.id === review.evidenceId && v.teamId === team.id && v.state === 'uncertain');
    if (!liveOpen(e, m, now) || !proof || m.voice.reviews.some(r => r.evidenceId === proof.id) || !Number.isFinite(startAt) || !Number.isFinite(endAt) || endAt > now || endAt - startAt < m.voice.policy.durationMs || startAt < proof.startAt || (m.opensAt && startAt < Date.parse(m.opensAt)) || (m.closesAt && endAt >= Date.parse(m.closesAt))) throw userError('Revisão exige lacuna pendente, intervalo compatível e prova externa explícita; não é tempo observado pelo bot.');
    awardMission(e, m, team.id, 10, ctx, {stageId: 'presence', now});
    m.voice.reviews.push({id: randomUUID(), evidenceId: proof.id, teamId: team.id, startAt, endAt, reason, actorId: ctx.actorId, at: now, source: 'staff_external_evidence'});
    return team.id;
  });
}
