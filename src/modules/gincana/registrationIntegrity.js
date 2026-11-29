export function validateRegistration(event,old){
 const r=event.registration;if(!r){if(old?.registration)throw Error('Preserve o histórico de inscrições.');return;}
 if(!['open','closed'].includes(r.status)||!Number.isInteger(r.limit)||r.limit<1||r.limit>1250||!Array.isArray(r.entries)||!Array.isArray(r.groups)||!Array.isArray(r.draws))throw Error('Inscrições inválidas.');
 if(r.rules.length>400||!Number.isInteger(r.nextSequence))throw Error('Regras/sequência de inscrição inválidas.');
 const ids=new Set(),sequences=new Set(),active=new Set();
 for(const e of r.entries){
  if(typeof e.id!=='string'||ids.has(e.id)||typeof e.userId!=='string'||!Number.isInteger(e.sequence)||e.sequence<1||sequences.has(e.sequence)||e.sequence>=r.nextSequence||!['registered','waitlisted','withdrawn','assigned','ineligible'].includes(e.status)||typeof e.availability!=='string'||e.availability.length>200||typeof e.leadershipInterest!=='boolean')throw Error('Inscrição individual inválida.');
  ids.add(e.id);sequences.add(e.sequence);if(['registered','waitlisted','assigned'].includes(e.status)){if(active.has(e.userId))throw Error('Inscrição ativa duplicada.');active.add(e.userId);}
 }
 const occupied=new Set([...event.teams.flatMap(t=>t.members),...r.entries.filter(e=>e.status==='registered').map(e=>e.userId)]).size;
 // Team management remains compatible, but the registration service never overbooks.
 if(r.entries.some(e=>e.status==='registered')&&occupied>r.limit)throw Error('Inscrições excedem a capacidade da edição.');
 for(const g of r.groups)if(new Set(g.userIds).size!==g.userIds.length||g.userIds.length<2||g.userIds.length>10||g.consents.some(id=>!g.userIds.includes(id))||!['pending','approved','denied','declined'].includes(g.status))throw Error('Grupo de inscrição inválido.');
 for(let i=0;i<(old?.registration?.draws?.length||0);i++)if(JSON.stringify(old.registration.draws[i])!==JSON.stringify(r.draws[i]))throw Error('Sorteios são append-only.');
 if(old?.registration?.distributed&&!r.distributed)throw Error('Não apagar distribuição oficial.');
 if(r.draws.length>1)throw Error('Somente uma distribuição oficial por edição.');
 if(r.distributed&&(!event.officialDistribution||r.status!=='closed'||r.draws.length!==1))throw Error('Distribuição oficial inconsistente.');
}
