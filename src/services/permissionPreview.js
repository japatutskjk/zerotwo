import {AsyncLocalStorage} from 'node:async_hooks';

export const PREVIEW_ROLES=Object.freeze({administrator:'Administrador',presenter:'Apresentador',leader:'Líder',vice:'Vice-líder',member:'Membro participante'});
const selected=new Map(),scope=new AsyncLocalStorage(),TTL=30*60_000;
export const isBotOwner=userId=>!!process.env.OWNER_ID&&userId===process.env.OWNER_ID.trim();
const key=(guildId,userId)=>`${guildId}:${userId}`;
export function selectedPreview(guildId,userId){
 if(!isBotOwner(userId))return null;
 const value=selected.get(key(guildId,userId));
 if(value?.expires>Date.now())return {...value};
 selected.delete(key(guildId,userId));return null;
}
export function setPermissionPreview(guildId,userId,role,teamId=null){
 if(!isBotOwner(userId))throw Error('Somente o owner do bot pode usar Ver como.');
 if(role===null){selected.delete(key(guildId,userId));return null;}
 if(!Object.hasOwn(PREVIEW_ROLES,role))throw Error('Perfil de visualização inválido.');
 const value={role,teamId,expires:Date.now()+TTL};selected.set(key(guildId,userId),value);return {...value};
}
// Só uma execução iniciada pelo owner usa a simulação. Workers e outras pessoas
// consultam as permissões reais, mesmo quando o owner mantém um perfil selecionado.
export function effectivePreview(guildId,userId){const value=scope.getStore();return value&&value.guildId===guildId&&value.userId===userId?selectedPreview(guildId,userId):null;}
export function effectivePreviewForUser(userId){const value=scope.getStore();return value&&value.userId===userId?selectedPreview(value.guildId,userId):null;}
export function withPermissionPreview(source,run){const userId=source.user?.id||source.author?.id,guildId=source.guildId||source.guild?.id;return scope.run({guildId,userId},run);}
export function previewTeamRole(team,userId){const value=effectivePreviewForUser(userId);return value&&value.teamId===team?.id&&['leader','vice','member'].includes(value.role)?value.role:null;}
