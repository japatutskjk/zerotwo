import {markCommandChange} from './commandAudit.js';
import { jsonStore } from './jsonStore.js';
import { operationContext,operation } from '../modules/gincana/operationContext.js';
import { randomUUID } from 'node:crypto';
import {effectivePreview} from './permissionPreview.js';
const store = jsonStore('config.json');
const defaults = { schemaVersion: 2, adminsVeemConfig: true, enabled: false, adminRoleId: null, adminUserId: null, activeEventId: null, commandChannels: { mode: 'all', ids: [] }, publicationChannelId: null, auditChannelId: null, errorChannelId: null };
export const readGincanaConfig = guildId => {
  const saved = store.select(guildId, {}, guild => guild.gincana || {});
  return { ...defaults, rankingChannelId:null,rankingDebounceMs:2000,rankingFreezeOnPause:true,rankingAnnouncements:true, maxMembersPerTeam:5, leaderCapabilities:[],viceCapabilities:[],representativeSubmissions:false, ...saved,publicPanels:{hubChannelId:null,gameChannelId:null,...saved.publicPanels},recognition:{hallChannelId:null,exportRetentionDays:7,archiveAfterDays:365,monitorReplays:false,...saved.recognition},timeZone:saved.timeZone||'America/Sao_Paulo',scheduler:{enabled:false,...saved.scheduler},announcements:{enabled:false,templates:{},...saved.announcements},missionChannelId:saved.missionChannelId??null, registration:{channelId:null,limit:200,waitlistEnabled:true,groupsEnabled:false,...saved.registration}, teamProvisioning: {enabled:true,categoryId:null,staffRoleIds:[],channelPrefix:'',...saved.teamProvisioning}, commandChannels: { ...defaults.commandChannels, ...saved.commandChannels, ids: [...new Set(saved.commandChannels?.ids || [])] } };
};
export function setGincanaConfig(guildId, patch, { replace = false } = {}) {
  store.change(guildId, {}, config => {
    const context = operationContext.getStore() || {};
    config.configOperations ??= {};
    if (context.operationId && (config.configOperations[context.operationId]||config.configOperations[context.operationId.replace(/^msg:/,'message:')])) return;
    const before = readGincanaConfig(guildId);
    config.gincana = { ...(replace ? {} : before), ...patch, schemaVersion: 2 };
    markCommandChange({actorId:context.actorId,type:'config-save'});
    config.gincana.foundationVersion=1;config.version=(config.version||0)+1;
    config.configAudit ??= [];
    const id = context.operationId || randomUUID();
    config.configAudit.push({ id, actorId: context.actorId || null, at: new Date().toISOString(), patch, before });
    if (context.operationId) config.configOperations[id] = true;
  });
  return readGincanaConfig(guildId);
}
export function resetGincanaConfig(guildId,{preserveInternalBindings=false}={}) {
  const current=readGincanaConfig(guildId),bindings=preserveInternalBindings?{gincanaFlowVersion:1,...(current.announcementHooks?{announcementHooks:current.announcementHooks}:{})}:{};
  return setGincanaConfig(guildId, {...structuredClone(defaults),...bindings}, { replace: true });
}
export const isGuildOrBotOwner=(guild,userId)=>!!guild&&!!userId&&(userId===guild.ownerId||!!process.env.OWNER_ID&&userId===process.env.OWNER_ID.trim());
export async function canConfigureGincana(guild,userId){
 const preview=effectivePreview(guild?.id,userId);if(preview)return preview.role==='administrator';
 if(isGuildOrBotOwner(guild,userId))return true;if(!guild?.id)return false;let c=readGincanaConfig(guild.id);if(c.gincanaFlowVersion!==1)return false;if(c.adminUserId===userId)return true;if(!c.adminRoleId)return false;
 const member=await guild.members.fetch({user:userId,force:true}).catch(()=>null);c=readGincanaConfig(guild.id);return c.gincanaFlowVersion===1&&!!member&&!member.user?.bot&&(c.adminUserId===userId||!!(c.adminRoleId&&member.roles?.cache?.has(c.adminRoleId)));
}
export function isOwner(guild, userId) {
  if(!guild||!userId)return false;
  const preview=effectivePreview(guild.id,userId);if(preview)return preview.role==='administrator';
  if(isGuildOrBotOwner(guild,userId))return true;
  if(!guild.id)return false;
  const c=readGincanaConfig(guild.id);if(c.gincanaFlowVersion!==1)return false;
  return c.adminUserId===userId||!!(c.adminRoleId&&guild.members?.cache?.get(userId)?.roles?.cache?.has(c.adminRoleId));
}
export async function isGincanaAdmin(guild, userId) {
  const preview=effectivePreview(guild.id,userId);if(preview)return ['administrator','presenter'].includes(preview.role);
  if (isGuildOrBotOwner(guild, userId)) return true;
  let config = readGincanaConfig(guild.id);
  if (config.adminUserId === userId || config.presenterIds?.includes(userId)) return true;
  if (!config.adminRoleId) return false;
  const member = await guild.members.fetch({ user: userId, force: true }).catch(() => null);
  config = readGincanaConfig(guild.id);
  return isGuildOrBotOwner(guild, userId) || config.adminUserId === userId || !!config.presenterIds?.includes(userId) || !!(config.adminRoleId && member?.roles.cache.has(config.adminRoleId));
}
export async function requireGincanaAdmin(guild, userId) {
  const config = readGincanaConfig(guild.id);
  if (!config.enabled) throw new Error('A gincana está desativada. O dono do bot ou do servidor pode ativá-la em `zero.config gincana`.');
  if (await isGincanaAdmin(guild, userId) && readGincanaConfig(guild.id).enabled) return;
  throw new Error('Você não tem acesso à administração da gincana.');
}

export function ensureGuildDefaults(guildId){if(!/^\d{17,20}$/.test(guildId))throw new Error('ID de servidor inválido.');if(store.read(guildId,{}).gincana)return readGincanaConfig(guildId);return operation({operationId:`guild-defaults:${guildId}`,type:'guild-bootstrap'},()=>{const defaults=readGincanaConfig(guildId);return setGincanaConfig(guildId,{...defaults,gincanaFlowVersion:1,teamProvisioning:{...defaults.teamProvisioning,channelPrefix:'🏠・'}});});}
