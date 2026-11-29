import {leadershipRole} from './capabilities.js';
import {repositoryEvents} from '../../services/jsonStore.js';
import { randomUUID } from 'node:crypto';
import { newSession, MessageFlags } from '../../services/panels.js';
import { ownTeam, getEvent } from '../../services/gincanaService.js';
import { requireAccess } from './access.js';
import { buildScreen } from './ui.js';
export const screens = new Set();
export const publications = new Map();
const busy = new Set();
export function acquireScreen(id) {
  if (busy.has(id)) return null;
  busy.add(id); return () => busy.delete(id);
}
export async function newScreen(source, extra = {}) {
  const user = source.author || source.user;
  const access = await requireAccess(source.guild, user.id, source.channel);
  const team = ownTeam(getEvent(source.guildId), user.id);
  return newSession('g2', { guild: source.guild, guildId: source.guildId, author: user }, { guild: source.guild, channel: source.channel, channelId: source.channelId || source.channel?.id, access: access.admin?'admin':leadershipRole(team,user.id)||'member', page:'home', ...extra });
}
export async function openScreen(message, extra = {}) {
  const s = await newScreen(message, extra);
  s.message = await message.channel.send({ ...buildScreen(s), flags: MessageFlags.IsComponentsV2 });
  screens.add(s); return s;
}
export function pending(s, request) {
  s.pending={id:randomUUID().slice(0,12),operationId:randomUUID(),previousPage:s.page,eventId:getEvent(s.guildId)?.id,...request};s.page='confirm';
}
export async function refreshScreens(guildId, skip, {pages} = {}) {
  for(const s of screens){
    if(s.expires<Date.now()){screens.delete(s);continue;}
    if(s.guildId!==guildId||s===skip)continue;
    if(pages&&(!pages.includes(s.page||'home')||busy.has(s.id)))continue;
    try{
      const a=await requireAccess(s.guild,s.ownerId,s.channel);
      if(pages&&(!pages.includes(s.page||'home')||busy.has(s.id)||s.expires<Date.now()))continue;
      const t=ownTeam(getEvent(guildId),s.ownerId);
      s.access=a.admin?'admin':leadershipRole(t,s.ownerId)||'member';
      if(s.access!=='admin'&&(['points','events','history','summary','eventhistory'].includes(s.page)||(s.page==='confirm'&&s.pending?.kind!=='leave')))s.page='home';
      if(s.message?.edit)await s.message.edit(buildScreen(s));
    }catch{ /* Sem permissão: a próxima interação será recusada pelo serviço de acesso. */ }
  }
}
// Ativado no runtime. Agrupa alterações de todas as famílias sem tocar formulários.
export function startPanelUpdates({events=repositoryEvents,setTimer=setTimeout,clearTimer=clearTimeout,delay=2000}={}) {
 const pending=new Map();let stopped=false;
 const schedule=(guildId,state)=>{
  if(stopped||state.timer||state.running)return;
  state.timer=setTimer(async()=>{
   state.timer=null;if(stopped)return;state.running=true;state.dirty=false;
   try{await refreshScreens(guildId,undefined,{pages:['home','ranking']});}
   finally{state.running=false;if(!stopped&&state.dirty)schedule(guildId,state);else pending.delete(guildId);}
  },delay);state.timer?.unref?.();
 };
 const listener=event=>{
  if(stopped||!['gincanas.json','config.json'].includes(event.file)||![...screens].some(s=>s.guildId===event.guildId&&s.expires>Date.now()&&['home','ranking'].includes(s.page||'home')))return;
  const state=pending.get(event.guildId)||{dirty:false,running:false,timer:null};state.dirty=true;pending.set(event.guildId,state);schedule(event.guildId,state);
 };
 events.on('commit',listener);
 return()=>{stopped=true;events.off('commit',listener);for(const state of pending.values())if(state.timer)clearTimer(state.timer);pending.clear();};
}
const cleanup=setInterval(()=>{
  for(const [id,p] of publications)if(p.expires<Date.now())publications.delete(id);
  for(const s of screens)if(s.expires<Date.now())screens.delete(s);
},60_000);
cleanup.unref();
