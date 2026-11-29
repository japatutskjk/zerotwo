import {guildResetting} from '../../services/guildActivity.js';
import {randomUUID} from 'node:crypto';
import {readEvents,changeEvents} from '../../services/gincanaStore.js';
import {getEvent} from '../../services/gincanaService.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {operation} from './operationContext.js';
import {isGame} from './gameState.js';
import {choiceGame,gameRemaining} from './gameRules.js';
function pauseUnknown(m,now,reason){const g=m.game,last=g.runtime?.lastAt??g.runningSince??now;if(g.runningSince!=null)g.remainingMs=Math.max(0,g.remainingMs-Math.max(0,last-g.runningSince));g.runningSince=null;m.status='paused';g.clockReview={at:now,reason};g.history.push({id:randomUUID(),kind:'clock_uncertain',at:now,reason});}
export function recoverGames(gid,{now=Date.now(),reason='Reinício: retomar explicitamente, sem inferir tempo offline.'}={}){if(!readEvents(gid).some(e=>!['finished','archived'].includes(e.status)&&e.missions.some(m=>isGame(m)&&m.status==='open')))return;return operation({type:'game-recovery',now},()=>changeEvents(gid,es=>{for(const e of es.filter(e=>!['finished','archived'].includes(e.status)))for(const m of e.missions.filter(m=>isGame(m)&&m.status==='open'))pauseUnknown(m,now,reason);}));}
export function processGames(gid,{now=Date.now(),epoch='test'}={}){
 const e=getEvent(gid);if(!e?.missions.some(m=>isGame(m)&&m.status==='open'))return;
 return operation({type:'game-tick',now},()=>changeEvents(gid,es=>{const current=es.find(v=>v.id===e.id);for(const m of current.missions.filter(m=>isGame(m)&&m.status==='open')){const g=m.game;if(!readGincanaConfig(gid).enabled){pauseUnknown(m,now,'Comando desativado durante competição.');continue;}if(current.status!=='running'||current.emergency?.active)continue;
  if(g.runtime?(g.runtime.epoch!==epoch||now<g.runtime.lastAt||now-g.runtime.lastAt>20000):(g.runningSince!=null&&now-g.runningSince>20000)){pauseUnknown(m,now,'Lacuna do processo/relógio: retomar explicitamente.');continue;}
  if(gameRemaining(m,now)<=0&&!g.roundClosed){g.remainingMs=0;g.runningSince=null;g.roundClosed=true;g.history.push({id:randomUUID(),kind:'deadline',index:g.roundIndex,at:now});if(!choiceGame(g.kind)||g.roundIndex+1>=g.questions.length)m.status='closed';}
  g.runtime={epoch,lastAt:now};
 }}));
}
export function startGames(client,{clock=Date.now,setTimer=setInterval,clearTimer=clearInterval,logger=console.error}={}){const epoch=randomUUID(),recovered=new Set();let stopped=false;const tick=()=>{if(stopped)return;for(const guild of client.guilds.cache.values())try{if(guildResetting(guild.id))continue;if(client.isReady?.()===false){recoverGames(guild.id,{now:clock(),reason:'Gateway indisponível: retomar explicitamente, sem consumir tempo offline.'});continue;}if(!recovered.has(guild.id)){recoverGames(guild.id,{now:clock()});recovered.add(guild.id);}processGames(guild.id,{now:clock(),epoch});}catch{recovered.delete(guild.id);logger('Minijogos: escrita pendente; recuperar antes de retomar.');}};const timer=setTimer(tick,10000);timer?.unref?.();tick();return ()=>{stopped=true;clearTimer(timer);};}
