export function validateFiveGincana(e){
 if(e.gincanaFlowVersion==null||e.gincanaFlowVersion===0)return;
 if(e.gincanaFlowVersion!==1)throw Error('Versão de gincana não suportada.');
 if(e.teams.length>5)throw Error('A gincana aceita somente cinco equipes.');
 const r=e.enrollment,kinds=['quiz','treasure','anagram','memory','bingo'];
 if(!r||typeof r.open!=='boolean'||(r.open&&e.status!=='preparation')||typeof r.publicationEnabled!=='boolean'||typeof r.generation!=='string'||!Array.isArray(r.requests)||!Array.isArray(e.days)||e.days.length!==5||e.days.some((d,n)=>d.number!==n+1||d.kind!==kinds[n]||(d.gameId&&!e.missions.some(m=>m.id===d.gameId&&m.game?.kind===d.kind))))throw Error('Preparação da gincana inválida.');
 const ids=new Set(),pending=new Set(),teams=new Set([...e.teams,...e.deletedTeams].map(t=>t.id));
 for(const p of r.requests){if(typeof p.id!=='string'||!p.id||ids.has(p.id)||!teams.has(p.teamId)||!/^\d{17,20}$/.test(p.userId)||!['member','leader'].includes(p.kind)||!['pending','accepted','rejected','closed','cancelled'].includes(p.status)||!Number.isFinite(Date.parse(p.at)))throw Error('Solicitação de equipe inválida.');ids.add(p.id);if(p.status==='pending'){if(pending.has(p.userId))throw Error('Pessoa com mais de uma solicitação pendente.');pending.add(p.userId);}}
}
