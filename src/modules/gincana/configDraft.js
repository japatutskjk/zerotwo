import {validPanelMedia,validateBanner,DEFAULT_BANNER} from '../../services/panelMedia.js';
import {validateSetupChannel} from './setupInfrastructure.js';
import {validateSetup} from './setupSchema.js';
import {privacyPolicy} from './privacyRules.js';

import {announcementTemplates,validateTemplate} from './announcementState.js';
import { readGincanaConfig, setGincanaConfig, isOwner, canConfigureGincana } from '../../services/guildConfig.js';
import { operation } from './operationContext.js';
import { userError } from '../../services/chatPrompt.js';
import { acceptedChannels } from './access.js';
import { ChannelType } from 'discord.js';
import { readEvents } from '../../services/gincanaStore.js';
import { validateCapabilities } from './capabilities.js';
import {publicPanelChannel} from './fixedPanels.js';

export const draftConfig = session => ({ ...readGincanaConfig(session.guildId), ...session.configPatch });
export function stageConfig(session, patch) {
  session.configBase ??= {};
  session.configPatch ??= {};
  const saved = readGincanaConfig(session.guildId);
  for (const key of Object.keys(patch)) {
    if (!(key in session.configBase)) session.configBase[key] = structuredClone(saved[key]);
    session.configPatch[key] = structuredClone(patch[key]);
  }
  session.configNotice = 'Alterações pendentes. Clique em Salvar alterações para aplicar.';
}
export function discardConfig(session) {
  session.configPatch = {};
  session.configBase = {};
  session.emptyPolicyConfirmed = false;
  session.configNotice = 'Alterações descartadas. Exibindo a configuração salva.';
}
export async function commitConfig(session, interaction) {
  if(session.guildId!==interaction.guildId||interaction.guild.id!==session.guildId)throw userError('Esta configuração pertence a outro servidor.');
  const assertOwner = async () => { if (!await canConfigureGincana(interaction.guild, interaction.user.id)) throw userError('Somente os donos do bot ou do servidor podem salvar configurações.'); };
  await assertOwner();
  const patch = structuredClone(session.configPatch || {});
  if(patch.publicPanels){const p=patch.publicPanels;if(!p||Array.isArray(p)||Object.keys(p).some(k=>!['hubChannelId','gameChannelId'].includes(k)))throw userError('Configuração de painéis fixos inválida.');for(const id of Object.values(p))if(id!==null){if(!/^\d{17,20}$/.test(id))throw userError('Escolha um canal válido para o painel.');await publicPanelChannel(interaction.guild,id);}}
  if(patch.setup)try{validateSetup(patch.setup,session.guildId);}catch(error){throw userError(error.message);}
  if('adminsVeemConfig' in patch&&typeof patch.adminsVeemConfig!=='boolean')throw userError('A consulta da staff deve ser ativada ou desativada.');
  if(patch.recognition){try{privacyPolicy(patch.recognition);}catch(error){throw userError(error.message);}if(patch.recognition.hallChannelId){const ch=await interaction.guild.channels.fetch(patch.recognition.hallChannelId).catch(()=>null);if(!ch||ch.guildId!==interaction.guildId||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw userError('Canal do Hall inválido.');}}
  for(const key of ['leaderCapabilities','viceCapabilities'])if(key in patch&&!validateCapabilities(patch[key]))throw userError('Lista contém capacidade não delegável ou inválida.');
  if('representativeSubmissions' in patch&&typeof patch.representativeSubmissions!=='boolean')throw userError('Política de entregas por representante inválida.');
  if(patch.registration){const r=patch.registration;if(!Number.isInteger(r.limit)||r.limit<1||r.limit>1250||typeof r.waitlistEnabled!=='boolean'||typeof r.groupsEnabled!=='boolean')throw userError('Política de inscrições inválida.');if(r.channelId){const ch=await interaction.guild.channels.fetch(r.channelId).catch(()=>null);if(!ch||ch.guildId!==session.guildId||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw userError('Canal de inscrições inválido.');}if(readEvents(session.guildId).some(e=>e.registration&&e.status==='preparation'&&e.registration.limit>r.limit))throw userError('Ajuste primeiro o limite das edições em preparação.');}
  if(patch.scheduler&&typeof patch.scheduler.enabled!=='boolean')throw userError('Política de agendamento inválida.');if('timeZone' in patch)throw userError('A escolha de fuso foi removida. Use horários nativos do Discord no agendamento.');if(patch.announcements&&(typeof patch.announcements.enabled!=='boolean'||!patch.announcements.templates||Object.entries(patch.announcements.templates).some(([key,t])=>!Object.hasOwn(announcementTemplates,key)||!validateTemplate(t))))throw userError('Modelos/política de anúncio inválidos.');
  if(patch.panelMedia){if(!validPanelMedia(patch.panelMedia))throw userError('Configuração de mídia inválida. Use um banner HTTPS válido.');const previous=readGincanaConfig(session.guildId).panelMedia?.bannerUrl||DEFAULT_BANNER;if(patch.panelMedia.enabled&&patch.panelMedia.bannerUrl!==previous&&patch.panelMedia.bannerUrl!==DEFAULT_BANNER)try{await validateBanner(patch.panelMedia.bannerUrl);}catch(error){throw userError(error.message);}}
  if(patch.announcementHooks){const current=readGincanaConfig(session.guildId).announcementHooks||{};if(Object.entries(current).some(([id,v])=>v.phase==='creating'&&!patch.announcementHooks[id]))throw userError('Reconcilie a criação incerta antes de preparar outro webhook.');}
  if (!Object.keys(patch).length) throw userError('Não há alterações pendentes para salvar.');
  if (patch.adminRoleId) {
    const role = await interaction.guild.roles.fetch(patch.adminRoleId).catch(() => null);
    if (!role || role.managed || role.id === interaction.guildId) throw userError('O cargo selecionado não é mais válido.');
  }
  if (patch.adminUserId) {
    const member = await interaction.guild.members.fetch(patch.adminUserId).catch(() => null);
    if (!member || member.user.bot) throw userError('O administrador selecionado não está mais no servidor.');
  }
  if (patch.commandChannels) {
    patch.commandChannels.ids = [...new Set(patch.commandChannels.ids)];
    if (patch.commandChannels.mode === 'selected' && !patch.commandChannels.ids.length && !session.emptyPolicyConfirmed) throw userError('Confirme a restrição sem canais antes de salvar.');
    const original = session.configBase.commandChannels?.ids || [];
    for (const id of patch.commandChannels.ids.filter(id => !original.includes(id))) {
      const channel = await interaction.guild.channels.fetch(id).catch(() => null);
      if (!channel || channel.guildId !== interaction.guildId || !acceptedChannels.includes(channel.type)) throw userError('Um canal adicionado foi apagado ou não é mais válido.');
    }
  }
  for (const key of ['publicationChannelId', 'auditChannelId','rankingChannelId','missionChannelId']) if (patch[key]) {
    const channel = await interaction.guild.channels.fetch(patch[key]).catch(() => null);
    if (!channel || channel.guildId !== interaction.guildId || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) throw userError('O canal de publicação/auditoria não é mais válido.');
  }
  if(patch.errorChannelId) await validateSetupChannel(interaction.guild,'errors',patch.errorChannelId);
  if('rankingDebounceMs' in patch&&![1000,2000,3000].includes(patch.rankingDebounceMs))throw userError('O agrupamento do ranking deve ser 1, 2 ou 3 segundos.');
  for(const key of ['rankingFreezeOnPause','rankingAnnouncements'])if(key in patch&&typeof patch[key]!=='boolean')throw userError('Política do ranking inválida.');
  if(patch.teamProvisioning){
    const p=patch.teamProvisioning;if(p.channelPrefix!==undefined&&!['','🏠・'].includes(p.channelPrefix))throw userError('Padrão de canais de equipe inválido.');
    if(typeof p.enabled!=='boolean'||!Array.isArray(p.staffRoleIds)||p.staffRoleIds.length>10)throw userError('Configuração de recursos inválida.');
    if(p.categoryId){const ch=await interaction.guild.channels.fetch(p.categoryId).catch(()=>null);if(!ch||ch.guildId!==interaction.guildId||ch.type!==ChannelType.GuildCategory)throw userError('A categoria não existe mais.');}
    for(const id of p.staffRoleIds){const role=await interaction.guild.roles.fetch(id).catch(()=>null);if(!role||role.managed||role.id===interaction.guildId)throw userError('Cargo adicional da staff inválido.');}
  }
  if(patch.maxMembersPerTeam!==undefined&&(!Number.isInteger(patch.maxMembersPerTeam)||patch.maxMembersPerTeam<1||patch.maxMembersPerTeam>50||readEvents(session.guildId).some(e=>e.teams.some(t=>t.members.length>patch.maxMembersPerTeam))))throw userError('Limite deve ser 1–50 e não pode ficar abaixo do tamanho de uma equipe existente.');
  await assertOwner();
  if (JSON.stringify(session.configPatch) !== JSON.stringify(patch)) {
    // A normalização de conjuntos não deve sobrescrever escolhas feitas durante a validação.
    const normalized = structuredClone(session.configPatch);
    if (normalized.commandChannels) normalized.commandChannels.ids = [...new Set(normalized.commandChannels.ids)];
    if (JSON.stringify(normalized) !== JSON.stringify(patch)) throw userError('As escolhas mudaram durante o salvamento. Clique em Salvar novamente.');
  }
  const latest = readGincanaConfig(session.guildId);
  for (const key of Object.keys(patch)) if (JSON.stringify(latest[key]) !== JSON.stringify(session.configBase[key])) throw userError('Outra configuração foi salva enquanto este painel estava aberto. Descarte as alterações e configure novamente para evitar sobrescrita.');
  operation({ actorId: interaction.user.id, operationId: interaction.id ? `int:${interaction.id}` : undefined, type: 'config-save' }, () => setGincanaConfig(session.guildId, patch));
  session.configBase = {}; session.configPatch = {}; session.emptyPolicyConfirmed = false;
  session.configNotice = '✅ Configurações salvas e aplicadas.';
}
