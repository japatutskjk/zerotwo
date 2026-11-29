import { teamPoints } from '../../services/gincanaService.js';
export function paginate(items, requested = 0, size = 10) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(pages - 1, Math.max(0, Number.isFinite(Number(requested)) ? Math.trunc(Number(requested)) : 0));
  return { items: items.slice(page * size, (page + 1) * size), page, pages, total: items.length };
}
export function ranking(event, kind = 'equipes', teamId) {
  if (!event) return [];
  if (kind === 'equipes') return [...event.teams].sort((a, b) => teamPoints(event, b) - teamPoints(event, a) || a.number - b.number).map(team => ({ id: team.id, number: team.number, name: team.name, points: teamPoints(event, team) }));
  const teams = teamId ? event.teams.filter(team => team.id === teamId) : event.teams;
  const ids = [...new Set(teams.flatMap(team => team.members))];
  return ids.map(id => ({ id, points: event.scores?.[id] ?? 0 })).sort((a, b) => b.points - a.points || compareSnowflakes(a.id,b.id));
}
export function compareSnowflakes(a,b){a=String(a);b=String(b);if(/^\d+$/.test(a)&&/^\d+$/.test(b)){const x=BigInt(a),y=BigInt(b);return x<y?-1:x>y?1:0;}return a.localeCompare(b);}
export const isRankingFrozen=event=>!!(event?.emergency?.active||event?.rankingFrozen||(event?.scoreboard?.enabled&&event.status==='paused'&&event.scoreboard.freezeOnPause!==false));
export const displayRanking=(event,kind='equipes',teamId,admin=false)=>ranking(!admin&&isRankingFrozen(event)?event.scoreboard?.snapshot||null:event,kind,teamId);
export function rankingProjection(event){return JSON.stringify({name:event.name,status:event.status,teams:event.teams.map(t=>({id:t.id,number:t.number,name:t.name,members:t.members,bonus:t.bonus||0})),scores:event.scores,missions:event.missions?.map(m=>({id:m.id,status:m.status,awards:m.awards})),rankingFrozen:!!event.rankingFrozen,emergency:!!event.emergency?.active});}
