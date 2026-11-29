import {gameRemaining} from './gameRules.js';
export const isGame = m => m?.engineVersion===3&&m.type==='minigame';
export function synchronizeGames(e,before,{now=Date.now()}={}){
 for(const m of (e.missions||[]).filter(isGame)){
  const g=m.game;
  for(const [uid,p]of Object.entries(g.participants))if(!p.revokedAt&&!e.teams.find(t=>t.id===p.teamId)?.members.includes(uid)){p.revokedAt=now;g.history.push({kind:'ineligible',userId:uid,teamId:p.teamId,at:now});}
  if(m.status!=='open'||e.status!=='running'||e.emergency?.active){if(g.runningSince!=null){g.remainingMs=gameRemaining(m,now);g.runningSince=null;}g.runtime=null;}
  else if(g.runningSince==null&&!g.roundClosed)g.runningSince=now;
 }
}
