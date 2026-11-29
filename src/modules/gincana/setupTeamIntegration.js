import {ChannelType,PermissionFlagsBits as P} from 'discord.js';
import {getEvent} from '../../services/gincanaService.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {userError} from '../../services/chatPrompt.js';

export async function organizeManagedTeams(guild,actorId,{authorize}={}){
 const current=getEvent(guild.id),categoryId=readGincanaConfig(guild.id).teamProvisioning.categoryId;
 if(!current?.teams.length||!categoryId)return {moved:0,reused:0};
 const category=await guild.channels.fetch(categoryId);if(category?.guildId!==guild.id||category.type!==ChannelType.GuildCategory)throw userError('A categoria de equipes não está disponível. Escolha outra em `zero.config gincana` → Recursos das equipes → Salvar alterações.');
 let moved=0,reused=0;
 for(const initial of current.teams){
  if(!initial.resources?.managed||initial.resources.ownerKey!==`${current.id}:${initial.id}`)continue;
  const role=initial.roleId?await guild.roles.fetch(initial.roleId):null;if(initial.roleId&&!role)throw userError(`O cargo da equipe ${initial.name} foi apagado. `+'Use `zero.gincana` → Equipes → Preparar recursos novamente.');
  for(const field of ['textChannelId','reviewChannelId']){
   if(!initial[field])continue;await authorize?.(guild,actorId);
   if(getEvent(guild.id)?.id!==current.id||readGincanaConfig(guild.id).teamProvisioning.categoryId!==categoryId)throw userError('A gincana ou categoria mudou. Atualize a configuração automática.');
   const team=getEvent(guild.id).teams.find(t=>t.id===initial.id);if(!team||team[field]!==initial[field])throw userError('Os recursos da equipe mudaram. Atualize antes de organizar.');
   const channel=await guild.channels.fetch(team[field]);
   if(!channel)throw userError(`Um canal da equipe ${team.name} foi apagado. Abra a equipe e use Preparar recursos novamente.`);
   if(channel.guildId!==guild.id||channel.type!==ChannelType.GuildText||(field==='reviewChannelId'&&team.reviewOwnerKey!==`${current.id}:${team.id}`))throw userError('Um canal não tem vínculo válido com a equipe. Nenhum recurso foi adotado pelo nome.');
   if(!channel.permissionOverwrites.cache.get(guild.id)?.deny.has(P.ViewChannel))throw userError(`O canal da equipe ${team.name} precisa ser privado. Use Preparar recursos novamente e confirme a correção das permissões.`);
   if(channel.parentId===categoryId){reused++;continue;}
   const all=await guild.channels.fetch();if(all?.values&&[...all.values()].filter(c=>c?.parentId===categoryId&&!c.isThread?.()).length>=50)throw userError('A categoria de equipes está cheia. Escolha outra em `zero.config gincana` → Recursos das equipes.');
   await authorize?.(guild,actorId);if(readGincanaConfig(guild.id).teamProvisioning.categoryId!==categoryId)throw userError('A categoria mudou durante a organização. Atualize o painel.');
   await channel.setParent(categoryId,{lockPermissions:false,reason:'Zero Two: organizar os recursos já vinculados à equipe'});moved++;
  }
 }return {moved,reused};
}
