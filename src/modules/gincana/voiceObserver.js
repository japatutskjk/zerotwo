import {randomUUID} from 'node:crypto';
import {Events, GatewayIntentBits, ChannelType, PermissionFlagsBits} from 'discord.js';
import {readEvents, changeEvents, selectEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {getEvent} from '../../services/gincanaService.js';
import {operation} from './operationContext.js';
import {awardMission} from './missionDomain.js';
import {liveMission, liveOpen, breakWindow} from './liveState.js';

export const MAX_VOICE_GAP = 20000;
const observerStates = new WeakMap();
export const voiceIntents = () => process.env.KYOTA_VOICE_ENABLED === 'false' ? [] : [GatewayIntentBits.GuildVoiceStates];
export function presenceDiagnostic(guild) {
  const reasons = [];
  if (!guild.client.options?.intents?.has(GatewayIntentBits.GuildVoiceStates)) reasons.push('GuildVoiceStates ausente: presença automática indisponível.');
  if (!guild.client.isReady?.() || guild.available === false) reasons.push('Gateway/servidor indisponível; nenhum minuto offline será contado.');
  if (!guild.voiceStates?.cache) reasons.push('Cache de estados de voz indisponível.');
  if (observerStates.get(guild.client)?.faulted) reasons.push('Monitor em recuperação de armazenamento: intervalos pendentes exigem nova observação.');
  const channels = (getEvent(guild.id)?.missions || []).filter(m=>liveMission(m)&&m.type==='voice').flatMap(m=>m.voice.policy.channelIds.map(id=>({missionId:m.id,channelId:id,eligible:!!eligibleVoiceChannel(guild,id)})));
  return {ok: !reasons.length, reasons, channels, privacy: 'Somente estados de conexão; sem áudio, gravação ou detecção de atenção/contas alternativas.'};
}
export function eligibleVoiceChannel(guild, id) {
  const ch = guild.channels.cache.get(id);
  return ch?.guildId === guild.id && ch.type === ChannelType.GuildVoice && id !== guild.afkChannelId && ch.permissionsFor(guild.members.me || guild.me)?.has(PermissionFlagsBits.ViewChannel);
}
export async function validateVoiceChannels(guild, ids) {
  for (const id of ids) {await guild.channels.fetch(id); if (!eligibleVoiceChannel(guild, id)) throw Object.assign(Error('Canal deve ser de voz deste servidor, visível ao bot e diferente de AFK.'), {publicMessage: 'Canal deve ser de voz deste servidor, visível ao bot e diferente de AFK.'});}
}
export function invalidatePresence(gid, reason, {now = Date.now()} = {}) {
  const existing = readEvents(gid);
  if (!existing.some(e => e.missions.some(m => liveMission(m) && (m.type === 'voice' ? Object.values(m.voice.windows).some(w => w.state === 'observing') : m.status === 'open' && m.arena.rounds.at(-1)?.status === 'open')))) return;
  return operation({type: 'voice-uncertainty', now}, () => changeEvents(gid, es => {
    for (const e of es) for (const m of e.missions.filter(liveMission)) {
      if (m.type === 'voice') {for (const tid of Object.keys(m.voice.windows)) if (m.voice.windows[tid].state === 'observing') breakWindow(m, tid, reason, now, true);}
      else if (m.status === 'open' && m.arena.rounds.at(-1)?.status === 'open') pauseUncertainArena(m, reason, now);
    }
  }));
}
function pauseUncertainArena(m, reason, now) {
  const a = m.arena, r = a.rounds.at(-1), last = a.runtime?.lastObservedAt ?? r.startedAt;
  if (r.runningSince != null) r.remainingMs = Math.max(0, r.remainingMs - Math.max(0, last - r.runningSince));
  r.runningSince = null; m.status = 'paused';
  a.clockReview = {at: now, reason, lastObservedAt: last};
  a.history.push({kind: 'clock_uncertain', at: now, roundId: r.id, reason});
}
export function observePresence(guild, {now = Date.now(), epoch = 'manual'} = {}) {
  const gid = guild.id;
  if (!selectEvents(gid,events=>events.some(e=>e.missions?.some(liveMission)))) return;
  const cfg = readGincanaConfig(gid), diag = presenceDiagnostic(guild), current = getEvent(gid);
  if (!diag.ok || !cfg.enabled) {invalidatePresence(gid, diag.reasons.join(' ') || 'Comando desativado.', {now}); return;}
  if (!current) return;
  if (!current.missions.some(m => liveMission(m) && liveOpen(current, m, now))) {
    if (current.missions.some(m=>liveMission(m)&&(m.type==='voice'?Object.values(m.voice.windows).some(w=>w.state==='observing'):m.arena.rounds.at(-1)?.runningSince!=null))) operation({type:'live-window-ended',now},()=>changeEvents(gid,()=>{}));
    return;
  }
  // Cache is read once per observation. A user contributes once, to one channel/team.
  const states = [...guild.voiceStates.cache.values()];
  const observationId = `voice:${epoch}:${now}:${randomUUID()}`;
  return operation({type: 'voice-observation', operationId: observationId, now}, () => changeEvents(gid, es => {
    const e = es.find(e => e.id === current.id);
    for (const m of e.missions.filter(m => liveMission(m) && m.type === 'arena' && liveOpen(e, m, now))) {
      const a=m.arena, previous=a.runtime;
      if (a.rounds.at(-1)?.status === 'open' && (previous ? (previous.epoch !== epoch || now < previous.lastObservedAt || now-previous.lastObservedAt > MAX_VOICE_GAP) : now-(a.rounds.at(-1).runningSince ?? now)>MAX_VOICE_GAP)) pauseUncertainArena(m, 'Cronômetro com lacuna: retomar explicitamente, sem apuração automática.', now);
      a.runtime={epoch,lastObservedAt:now};
    }
    for (const m of e.missions.filter(m => liveMission(m) && m.type === 'voice' && liveOpen(e, m, now))) {
      const p = m.voice.policy;
      for (const team of e.teams) {
        if (m.awards.some(a => a.teamId === team.id && a.stageId === 'presence')) continue;
        const channels = new Map(p.channelIds.filter(id => eligibleVoiceChannel(guild, id)).map(id => [id, new Set()]));
        for (const s of states) {
          const member = s.member || guild.members.cache.get(s.id);
          if (member?.user?.bot === false && !member.pending && team.members.includes(s.id) && guild.members.cache.has(s.id)) channels.get(s.channelId)?.add(s.id);
        }
        let w = m.voice.windows[team.id];
        const candidate = [...channels].filter(([, ids]) => ids.size >= p.minMembers).sort(([a], [b]) => a.localeCompare(b));
        const chosen = candidate.find(([id]) => w?.state === 'observing' && w.channelId === id) || candidate[0];
        if (w?.state === 'observing' && (w.epoch !== epoch || now < w.lastAt || now - w.lastAt > MAX_VOICE_GAP)) breakWindow(m, team.id, 'Lacuna de gateway/relógio ou reinício; intervalo não comprovado.', now, true);
        if (!chosen) {if (w?.state === 'observing') breakWindow(m, team.id, 'Menos membros elegíveis que o mínimo no mesmo canal.', now); continue;}
        const [channelId, users] = chosen;
        if (w?.state === 'observing' && w.channelId !== channelId) breakWindow(m, team.id, 'Troca de canal: intervalo contínuo reiniciado.', now);
        if (!w || w.state !== 'observing') m.voice.windows[team.id] = w = {state: 'observing', channelId, startAt: now, lastAt: now, epoch, minCount: users.size};
        w.lastAt = now; w.count = users.size; w.memberIds = [...users].sort(); w.minCount = Math.min(w.minCount, users.size);
        if (now - w.startAt >= p.durationMs) {
          const ctx = {actorId: guild.client.user.id, operationId: observationId};
          awardMission(e, m, team.id, 10, ctx, {stageId: 'presence', now});
          m.voice.evidence.push({id: randomUUID(), teamId: team.id, channelId, startAt: w.startAt, endAt: now, minCount: w.minCount, state: 'observed', source: 'gateway', at: now});
          w.state = 'awarded'; w.memberIds = [];
        }
      }
    }
  }));
}
export function installVoiceObserver(client, {clock = Date.now, intervalMs = 10000, timers = true, logger = console.error} = {}) {
  const epoch = randomUUID(), blocked = new Set(), listeners = [];
  const state = {faulted:false}; observerStates.set(client,state);
  const safely = fn => {try {fn();} catch (error) {state.faulted=true;logger('Presença: observação interrompida; conferir armazenamento.', error.publicMessage || error.message);}};
  const lose = shard => {for (const g of client.guilds.cache.values()) if (shard == null || g.shardId === shard) {blocked.add(g.shardId); invalidatePresence(g.id, 'Gateway desconectado/reiniciado; revisão da staff necessária.', {now: clock()});}};
  // Persistent active windows from a previous process must never inherit offline time.
  safely(() => lose());
  const tickGuild = g => {if (!state.faulted && !blocked.has(g.shardId)) observePresence(g, {now: clock(), epoch});};
  const tick = () => safely(() => {
    if(state.faulted){for(const g of client.guilds.cache.values()) invalidatePresence(g.id,'Falha temporária de armazenamento; continuidade não comprovada.',{now:clock()});state.faulted=false;}
    for (const g of client.guilds.cache.values()) tickGuild(g);
  });
  const on = (event, fn) => {const wrapped = (...args) => safely(() => fn(...args)); client.on(event, wrapped); listeners.push([event, wrapped]);};
  on(Events.ClientReady, () => {blocked.clear(); tick();});
  on(Events.VoiceStateUpdate, (old, next) => tickGuild(next.guild || old.guild));
  on(Events.ShardDisconnect, (_event, shard) => lose(shard));
  on(Events.ShardReconnecting, shard => lose(shard));
  on(Events.ShardResume, shard => {lose(shard); blocked.delete(shard);});
  on(Events.ShardReady, shard => {lose(shard); blocked.delete(shard);});
  on(Events.Invalidated, () => lose());
  on(Events.GuildUnavailable, g => {invalidatePresence(g.id, 'Servidor indisponível.', {now: clock()});});
  // Installation also works after ClientReady (tests and controlled reload).
  if (client.isReady?.()) blocked.clear();
  const timer = timers ? setInterval(tick, intervalMs) : null; timer?.unref();
  return {tick, stop() {if (timer) clearInterval(timer); for (const [event, fn] of listeners) client.off(event, fn); safely(() => lose()); observerStates.delete(client);}};
}
