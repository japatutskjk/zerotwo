import {previewTeamRole,effectivePreviewForUser} from '../../services/permissionPreview.js';
export const DELEGABLE = Object.freeze(['submission.create','representative.assign','replacement.request','team.notice','team.members.view','team.stats.view']);
export const NUNCA_CONCEDIVEL = Object.freeze(['points.write','team.create','team.delete','member.add','member.remove','member.transfer','role.manage','channel.manage','config.write','privileges.write','event.finish','leadership.assign']);
export function leadershipRole(team,userId) {
  if(effectivePreviewForUser(userId))return previewTeamRole(team,userId);
  return team?.members.includes(userId) ? team.leaderId===userId?'leader':team.viceId===userId?'vice':'member' : null;
}
export function can({action,admin=false,event,team,userId,config,mission,now=Date.now()}) {
  if(!event||!team||!config?.enabled||!event.teams.some(t=>t.id===team.id))return false;
  if(!DELEGABLE.includes(action))return admin;
  if(['paused','finished','archived'].includes(event.status)&&!action.endsWith('.view'))return false;
  if(admin)return true;
  const role=leadershipRole(team,userId);
  const granted=['leader','vice'].includes(role)&&Array.isArray(config[role+'Capabilities'])&&config[role+'Capabilities'].includes(action);
  const record=event.representatives?.[mission?.id]?.[team.id];
  const representative=action==='submission.create'&&config.representativeSubmissions===true&&role&&((record?.userId===userId&&!!record&&!record.revokedAt)||(mission?.engineVersion===1&&mission.type==='final'&&mission.participants?.[team.id]?.includes(userId)));
  if(!granted&&!representative)return false;
  if(action==='submission.create')return event.status==='running'&&mission?.status==='open'&&(!mission.opensAt||now>=Date.parse(mission.opensAt))&&(!mission.closesAt||now<Date.parse(mission.closesAt));
  if(action==='representative.assign')return mission?.status==='draft'&&(!mission.opensAt||now<Date.parse(mission.opensAt));
  return true;
}
export function validateCapabilities(value) {
  return Array.isArray(value)&&new Set(value).size===value.length&&value.every(cap=>DELEGABLE.includes(cap));
}
