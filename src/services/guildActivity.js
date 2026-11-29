import {jsonStore} from './jsonStore.js';
const resets=jsonStore('guild-resets.json');
export const guildResetting=gid=>resets.read(gid,{}).status==='running';
// Tracks live gateway operations so a destructive reset cannot race an existing command.
const active=new Map();
export const activeGuildOperations=gid=>active.get(gid)||0;
export function enterGuildOperation(gid){active.set(gid,activeGuildOperations(gid)+1);let released=false;return()=>{if(released)return;released=true;const n=activeGuildOperations(gid)-1;if(n>0)active.set(gid,n);else active.delete(gid);};}
