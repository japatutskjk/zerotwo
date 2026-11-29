import {validPanelMedia} from '../../services/panelMedia.js';
import {publicationAssets} from './publicationAssetsBackup.js';
import {validateSetup} from './setupSchema.js';
import {privacyPolicy} from './privacyRules.js';
import {validTimeZone} from './scheduleTime.js';
import {announcementTemplates,validateTemplate} from './announcementState.js';
import fs from'node:fs';import path from'node:path';import{validateEvents}from'./integrity.js';import{migrateEvent}from'./migration.js';
import { validateCapabilities } from './capabilities.js';
export function verifyData(data){
 const errors=[],warnings=[];let eventsCount=0;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 if(!object(data)||!object(data['config.json'])||!object(data['gincanas.json']))return {ok:false,events:0,errors:['Arquivos config.json/gincanas.json devem conter objetos JSON.'],warnings:[]};
 for(const [guildId,value]of Object.entries(data['config.json']||{})){
  const config=value?.gincana;if(!config)continue;
  if(!object(config)||(config.schemaVersion!==undefined&&(!Number.isInteger(config.schemaVersion)||config.schemaVersion<1||config.schemaVersion>2)))errors.push('Schema de configuração futuro ou não suportado.');
  if(config.panelMedia&&!validPanelMedia(config.panelMedia))errors.push('Mídia de painéis inválida.');
  if(config.publicPanels&&(!object(config.publicPanels)||Object.entries(config.publicPanels).some(([key,id])=>!['hubChannelId','gameChannelId'].includes(key)||(id!==null&&!/^\d{17,20}$/.test(id)))))errors.push('Configuração de painéis fixos inválida.');
  if(value.notificationRate&&(!Number.isFinite(value.notificationRate.lastAttemptAt)||value.notificationRate.lastAttemptAt<0))errors.push('Intervalo de notificações inválido.');
  if(value.fixedPanels?.hub){const b=value.fixedPanels.hub;if(!/^\d{17,20}$/.test(b.channelId)||typeof b.generation!=='string'||!b.generation||!['pending','creating','ready','repair_required'].includes(b.phase)||(b.messageId!=null&&!/^\d{17,20}$/.test(b.messageId)))errors.push('Vínculo do painel fixo inválido.');}
  if(config.gincanaFlowVersion!=null&&![0,1].includes(config.gincanaFlowVersion))errors.push('Versão de fluxo da gincana inválida.');
  if(config.presenterIds&&(!Array.isArray(config.presenterIds)||config.presenterIds.length>5||new Set(config.presenterIds).size!==config.presenterIds.length||config.presenterIds.some(id=>!/^\d{17,20}$/.test(id))))errors.push('Apresentadores inválidos: escolha até cinco pessoas diferentes.');
  if(config.announcementHooks&&Object.entries(config.announcementHooks).some(([id,h])=>!/^\d{17,20}$/.test(id)||!h||!['pending','creating','ready','repair_required'].includes(h.phase)||(h.id!=null&&!/^\d{17,20}$/.test(h.id))||(h.phase==='ready'&&!h.id)||(h.phase==='creating'&&!h.marker?.startsWith(`zero-two-avisos:${guildId}:${id}:`))||Object.keys(h).some(k=>!['phase','id','marker'].includes(k))))errors.push('Vínculos de webhook inválidos.');
  if(config.setup)try{validateSetup(config.setup,guildId);}catch(error){errors.push(error.message);}
  if(config.adminsVeemConfig!==undefined&&typeof config.adminsVeemConfig!=='boolean')errors.push('Política de consulta da staff inválida.');
  if(config.recognition)try{privacyPolicy(config.recognition);}catch(error){errors.push(error.message);}
  const r=config.registration;if(r&&(!Number.isInteger(r.limit)||r.limit<1||r.limit>1250||typeof r.waitlistEnabled!=='boolean'||typeof r.groupsEnabled!=='boolean'||(r.channelId!=null&&typeof r.channelId!=='string')))errors.push('Política de inscrições inválida.');
  if(config.scheduler&&typeof config.scheduler.enabled!=='boolean')errors.push('Política de scheduler inválida.');if(config.timeZone&&!validTimeZone(config.timeZone))errors.push('Fuso inválido.');if(config.announcements&&(typeof config.announcements.enabled!=='boolean'||!config.announcements.templates||Object.entries(config.announcements.templates).some(([key,t])=>!Object.hasOwn(announcementTemplates,key)||!validateTemplate(t))))errors.push('Política/modelos de anúncios inválidos.');
  if(config.errorChannelId!=null&&!/^\d{17,20}$/.test(config.errorChannelId))errors.push('Canal de erros inválido.');
  if(config.missionChannelId!=null&&typeof config.missionChannelId!=='string')errors.push('Canal de missões inválido.');
  if(config.rankingChannelId!=null&&typeof config.rankingChannelId!=='string')errors.push('Canal de ranking inválido.');
  if(config.rankingDebounceMs!==undefined&&![1000,2000,3000].includes(config.rankingDebounceMs))errors.push('Debounce de ranking inválido.');
  for(const key of ['leaderCapabilities','viceCapabilities'])if(key in config&&!validateCapabilities(config[key]))errors.push('Capacidade de liderança inválida.');
  if(config.activeEventId&&!(data['gincanas.json']?.[guildId]||[]).some(e=>e.id===config.activeEventId))errors.push('Referência de evento corrente órfã.');
  if(config.commandChannels&&(!['all','selected'].includes(config.commandChannels.mode)||!Array.isArray(config.commandChannels.ids)||config.commandChannels.ids.some(id=>typeof id!=='string')))errors.push('Política de canais inválida.');
  const p=config.teamProvisioning;if(p?.channelPrefix!==undefined&&!['','🏠・'].includes(p.channelPrefix))errors.push('Padrão de canais de equipe inválido.');if(p&&(typeof p.enabled!=='boolean'||(p.categoryId!=null&&typeof p.categoryId!=='string')||!Array.isArray(p.staffRoleIds)||p.staffRoleIds.some(id=>typeof id!=='string'||id===guildId)||p.staffRoleIds.length>10))errors.push('Política de recursos das equipes inválida.');
 }
 for(const [guildId,events]of Object.entries(data['gincanas.json']||{})){try{if(!Array.isArray(events)||events.some(e=>!object(e)||(e.schemaVersion!==undefined&&(!Number.isInteger(e.schemaVersion)||e.schemaVersion<1||e.schemaVersion>2))))throw Error('Schema de evento futuro ou não suportado.');const copy=structuredClone(events);copy.forEach(migrateEvent);validateEvents(copy,[],guildId);eventsCount+=copy.length;
  const active=data['config.json']?.[guildId]?.gincana?.activeEventId;if(active&&!copy.some(e=>e.id===active))throw Error('Referência de evento corrente órfã.');
  for(const event of copy){for(const item of event.missions){for(const award of item.awards||[])if(![...event.teams,...event.deletedTeams].some(t=>t.id===award.teamId))throw Error('Prêmio com equipe órfã.');}
   if(event.scoreboard?.pendingError)warnings.push('Placar requer atualização/revisão; saldos preservados.');
   for(const item of event.outbox)if(['error','repair_required'].includes(item.status))warnings.push('Outbox requer reconciliação.');
   for(const item of event.outbox)if(item.type==='team_sync'&&![...event.teams,...event.deletedTeams].some(t=>t.id===item.teamId))throw Error('Outbox com equipe órfã.');
   for(const team of event.teams)if(team.roleId||team.textChannelId)warnings.push('IDs de recursos existentes: existência/permissões no Discord não verificadas offline.');
  }
 }catch(error){errors.push(error.message);}}
 try{publicationAssets(data);}catch(error){errors.push(error.message);}
 return{ok:!errors.length,events:eventsCount,errors,warnings:[...new Set(warnings)]};
}
export function readData(directory){return Object.fromEntries(['config.json','gincanas.json'].map(name=>{const file=path.join(directory,name);return[name,fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')):{}];}));}
