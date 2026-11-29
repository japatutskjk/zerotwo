import {getEvent} from '../../services/gincanaService.js';
import { ChannelType } from 'discord.js';
import { isGincanaAdmin, isOwner, isGuildOrBotOwner, readGincanaConfig } from '../../services/guildConfig.js';
import { userError } from '../../services/chatPrompt.js';
import {effectivePreview,previewTeamRole} from '../../services/permissionPreview.js';
export const acceptedChannels = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildMedia];
export function canUseGincanaHere({ isGincanaAdmin: admin, guildConfig, channelId, parentChannelId }) {
  if (admin) return true;
  if(guildConfig.gincanaFlowVersion===1&&[guildConfig.registration?.channelId,guildConfig.missionChannelId,guildConfig.publicationChannelId,guildConfig.publicPanels?.hubChannelId,guildConfig.publicPanels?.gameChannelId].filter(Boolean).includes(channelId))return true;
  const policy = guildConfig.commandChannels ?? guildConfig.gincana?.commandChannels ?? { mode: 'all', ids: [] };
  return policy.mode === 'all' || policy.ids.includes(channelId) || (!!parentChannelId && policy.ids.includes(parentChannelId));
}
export async function requireAccess(guild, userId, channel, adminOnly = false, trustedMember) {
  if (!readGincanaConfig(guild.id).enabled) throw userError('A gincana está desativada. Os donos podem ativá-la em `zero.config gincana`.');
  let admin;
  const memberId = trustedMember?.id || trustedMember?.user?.id;
  if (memberId === userId) {
    const c = readGincanaConfig(guild.id);
    const hasRole = c.adminRoleId && (trustedMember.roles?.cache?.has(c.adminRoleId) || (Array.isArray(trustedMember.roles) && trustedMember.roles.includes(c.adminRoleId)));
    const preview=effectivePreview(guild.id,userId);
    admin = preview?['administrator','presenter'].includes(preview.role):isGuildOrBotOwner(guild, userId) || c.adminUserId === userId || !!c.presenterIds?.includes(userId) || !!hasRole;
  } else admin = await isGincanaAdmin(guild, userId);
  const config = readGincanaConfig(guild.id);
  if (!config.enabled) throw userError('A gincana foi desativada.');
  const channelId = channel?.id;
  const parentChannelId = channel?.isThread?.() ? channel.parentId : null;
  const reviewTeam=getEvent(guild.id)?.teams.find(t=>t.reviewChannelId===channelId&&(effectivePreview(guild.id,userId)?['leader','vice'].includes(previewTeamRole(t,userId)):[t.leaderId,t.viceId].includes(userId)));
  if (!reviewTeam&&!canUseGincanaHere({ isGincanaAdmin: admin, guildConfig: config, channelId, parentChannelId })) {
    const valid = config.commandChannels.ids.filter(id => guild.channels?.cache?.has(id));
    throw userError(`Use a gincana nos canais autorizados.${valid.length ? ' ' + valid.slice(0, 5).map(id => `<#${id}>`).join(', ') : ' Nenhum canal válido está liberado para membros.'}`);
  }
  if(!admin&&getEvent(guild.id)?.emergency?.active)throw userError('Gincana em manutenção. Aguarde a retomada pela staff.');
  if (adminOnly && !admin) throw userError('Esta ação é exclusiva dos administradores da gincana.');
  return { admin, config };
}
