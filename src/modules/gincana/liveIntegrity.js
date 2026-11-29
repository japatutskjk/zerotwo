const ARENA_GAMES = {quem: true, mimica: true, quiz: true, stop: true};
const assert = (v, message) => {if (!v) throw Error(message);};
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
export function validateLiveMission(m, e, old) {
  assert(['voice','arena'].includes(m.type) && ['draft','open','paused','closed','cancelled'].includes(m.status) && Array.isArray(m.awards), 'Modelo Voz/Arena inválido.');
  const teams = [...e.teams,...e.deletedTeams], prior = old?.missions?.find(v=>v.id===m.id), keys = new Set();
  for (const a of m.awards) {const key=`${a.teamId}:${a.stageId}`; assert(!keys.has(key) && teams.some(t=>t.id===a.teamId) && Number.isSafeInteger(a.points) && a.points>=0 && a.points<=1e12, 'Prêmio Voz/Arena inválido/repetido.'); keys.add(key);}
  for (const a of prior?.awards || []) {const current=m.awards.find(v=>v.id===a.id); assert(current,'Preserve prêmio de Voz/Arena.'); for (const key of ['id','teamId','stageId','at','actorId','operationId']) assert(same(a[key],current[key]),'Identidade do prêmio imutável.'); for (let i=0;i<(a.corrections?.length||0);i++) assert(same(a.corrections[i],current.corrections?.[i]),'Correções append-only.'); assert(a.points===current.points || (current.corrections?.length||0)>(a.corrections?.length||0),'Prêmio exige correção auditada.');}
  if (prior?.result) assert(same(prior.result,m.result),'Resultado consolidado imutável.');
  if (m.type==='voice') {
    const v=m.voice,p=v?.policy;
    assert(p && Array.isArray(p.channelIds) && p.channelIds.length>=1 && p.channelIds.length<=10 && new Set(p.channelIds).size===p.channelIds.length && p.channelIds.every(id=>/^\d{17,20}$/.test(id)) && Number.isInteger(p.minMembers) && p.minMembers>=1 && p.minMembers<=50 && Number.isInteger(p.durationMs) && p.durationMs>=60000 && p.durationMs<=14400000 && p.points===10 && Array.isArray(v.evidence) && Array.isArray(v.reviews),'Política de presença inválida.');
    for (const [tid,w] of Object.entries(v.windows)) assert(teams.some(t=>t.id===tid) && ['idle','uncertain','observing','awarded'].includes(w.state) && Number.isFinite(w.lastAt) && (w.state!=='observing' || (Number.isFinite(w.startAt) && w.startAt<=w.lastAt && w.minCount>=p.minMembers && p.channelIds.includes(w.channelId))), 'Janela de presença inválida.');
    for (const key of ['evidence','reviews']) for (let i=0;i<(prior?.voice?.[key]?.length||0);i++) assert(same(prior.voice[key][i],v[key][i]),'Prova/revisão de presença append-only.');
    if (m.planNumber===1) assert(p.minMembers===5 && p.durationMs===1200000,'Myroth exige presença 5×20.');
  } else {
    const a=m.arena; assert(a && a.representativeCount===4 && a.substitutionLimit===1 && a.rounds.length<=100 && same(m.placements,[40,30,20,10]),'Política Arena inválida.');
    for (const [tid,ids] of Object.entries(a.representatives)) assert(teams.some(t=>t.id===tid) && ids.length===4 && new Set(ids).size===4 && ids.every(id=>/^\d{17,20}$/.test(id)) && [0,1].includes(a.substitutions[tid]||0),'Representantes inválidos.');
    for (const r of a.rounds) assert(ARENA_GAMES[r.game] && ['open','closed','cancelled'].includes(r.status) && Number.isFinite(r.remainingMs) && r.remainingMs>=0 && r.rulings.every(v=>Number.isSafeInteger(v.score)&&v.score>=0&&v.score<=r.scoreLimit&&Number.isInteger(v.attempts)&&v.attempts>=0&&v.attempts<=r.attempts),'Rodada Arena inválida.');
    for (let i=0;i<(prior?.arena.history.length||0);i++) assert(same(prior.arena.history[i],a.history[i]),'Histórico Arena append-only.');
    for (const r of prior?.arena.rounds || []) {const current=a.rounds.find(v=>v.id===r.id); assert(current,'Preserve rodada.'); for (const key of ['id','number','game','prompt','rules','attempts','durationMs','startedAt','turns','scoreLimit','createdBy']) assert(same(r[key],current[key]),'Identidade de rodada imutável.'); if (r.status!=='open') assert(same(r,current),'Arbitragem encerrada imutável.');}
  }
}
