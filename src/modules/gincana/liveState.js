// Pure ledger hook: no gateway access, timers or external effects.
export const LIVE_TYPES = ['voice', 'arena'];
export const liveMission = m => m?.engineVersion === 2 && LIVE_TYPES.includes(m.type);
export const liveOpen = (e, m, now) => e.status === 'running' && !e.emergency?.active && m.status === 'open' && (!m.opensAt || now >= Date.parse(m.opensAt)) && (!m.closesAt || now < Date.parse(m.closesAt));
export function breakWindow(m, tid, reason, now, uncertain = false) {
  const w = m.voice.windows[tid];
  if (!w) return;
  if (w.state === 'observing') {
    m.voice.evidence.push({id: `${tid}:${w.startAt}:${m.voice.evidence.length}`, teamId: tid, channelId: w.channelId, startAt: w.startAt, endAt: w.lastAt, minCount: w.minCount, state: uncertain ? 'uncertain' : 'interrupted', reason, at: now});
  }
  Object.assign(w, {state: uncertain ? 'uncertain' : 'idle', startAt: null, lastAt: now, memberIds: [], count: 0, reason});
}
export function synchronizeLive(e, before, {now = Date.now()} = {}) {
  for (const m of e.missions || []) {
    if (!liveMission(m)) continue;
    const prior = before?.missions?.find(v => v.id === m.id);
    if (m.type === 'voice') {
      for (const [tid, w] of Object.entries(m.voice.windows)) {
        const team = e.teams.find(t => t.id === tid), old = before?.teams?.find(t => t.id === tid);
        if (w.state !== 'observing') continue;
        if (!liveOpen(e, m, now) || !team) breakWindow(m, tid, 'Pausa, janela ou equipe indisponível: reiniciar intervalo contínuo.', now);
        else if (old && JSON.stringify(old.members) !== JSON.stringify(team.members)) {
          const remaining = w.memberIds.filter(id => team.members.includes(id));
          if (remaining.length < m.voice.policy.minMembers) breakWindow(m, tid, 'Composição alterada: menos membros elegíveis que o mínimo.', now);
          else {w.memberIds = remaining; w.count = remaining.length; w.minCount = Math.min(w.minCount, remaining.length);}
        }
      }
    } else {
      const a = m.arena;
      for (const [tid, ids] of Object.entries(a.representatives)) {
        const members = e.teams.find(t => t.id === tid)?.members || [];
        const invalid = ids.filter(id => !members.includes(id));
        if (invalid.length && JSON.stringify(a.invalid[tid]) !== JSON.stringify(invalid)) {
          a.invalid[tid] = invalid;
          a.history.push({kind: 'ineligible', teamId: tid, userIds: invalid, at: now});
        } else if (!invalid.length) delete a.invalid[tid];
      }
      const r = a.rounds.at(-1);
      if (r?.status === 'open') {
        const active = liveOpen(e, m, now) && !Object.keys(a.invalid).length;
        if (!active && r.runningSince != null) {
          r.remainingMs = Math.max(0, r.remainingMs - Math.max(0, now - r.runningSince)); r.runningSince = null;
        } else if (active && r.runningSince == null && prior) r.runningSince = now;
      }
    }
  }
}
