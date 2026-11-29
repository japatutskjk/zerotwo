export function migrateEvent(event) {
  if (!event.foundationVersion) {
    event.foundationVersion = 1;
    event.version ??= 0;
    event.legacyBaseline ??= { scores: structuredClone(event.scores || {}), bonuses: Object.fromEntries((event.teams || []).map(t=>[t.id,t.bonus || 0])), notice: 'saldo legado sem histórico disponível' };
    event.outbox ??= [];
  }
  event.schemaVersion = 2;
  event.status ??= 'running';
  event.description ??= '';
  event.createdAt ??= null;
  event.scores ??= {};
  event.missions ??= [];
  event.nextMissionNumber ??= Math.max(1, ...event.missions.map(m => m.number + 1));
  event.transactions ??= [];
  event.operations ??= {};
  event.deletedTeams ??= [];
  let next = Math.max(event.nextTeamNumber || 1, ...event.teams.map(t => (t.number || 0) + 1));
  for (const team of event.teams) { team.bonus ??= 0; if (!team.number) team.number = next++; }
  event.nextTeamNumber = next;
  return event;
}
