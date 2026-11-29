import {readGincanaConfig,isOwner} from '../../services/guildConfig.js';
import {PREVIEW_ROLES,effectivePreview} from '../../services/permissionPreview.js';

export function gincanaProfile(guild,userId,event,{admin=false}={}){
 const preview=effectivePreview(guild?.id,userId);if(preview)return {...preview,label:PREVIEW_ROLES[preview.role],simulated:true};
 const c=readGincanaConfig(guild?.id),member=guild?.members?.cache?.get(userId),team=event?.teams.find(t=>t.members.includes(userId));
 const configured=isOwner(guild,userId)||c.adminUserId===userId||!!(c.adminRoleId&&member?.roles?.cache?.has(c.adminRoleId));
 const role=configured?'administrator':c.presenterIds?.includes(userId)?'presenter':admin?'administrator':team?.leaderId===userId?'leader':team?.viceId===userId?'vice':'member';
 return {role,label:PREVIEW_ROLES[role],teamId:team?.id||null,simulated:false};
}
