import { Collection, PermissionsBitField, PermissionFlagsBits as P, ChannelType } from 'discord.js';
import { EventEmitter } from 'node:events';

let serial=100000000000000000n;
const next=()=>String(++serial);
const bits=values=>new PermissionsBitField(values);
export function mockGuild() {
  const client=new EventEmitter();client.user={id:next()};
  const g={id:next(),ownerId:next(),client,ops:[],logs:new Collection(),fail:{}};
  const roles=new Collection(),channels=new Collection(),members=new Collection();
  function role(id,name,permissions=0n,position=1){const r={id,name,guild:g,managed:false,position,permissions:bits(permissions),color:0,
    async edit(p){g.ops.push(['role.edit',id]);if(p.permissions)r.permissions=bits(p.permissions);if(p.name)r.name=p.name;if(p.color)r.color=p.color;return r;}};
    Object.defineProperty(r,'members',{get:()=>members.filter(m=>m.roles.cache.has(id))});roles.set(id,r);return r;}
  role(g.id,'@everyone');const high=role(next(),'Bot',P.ManageWebhooks|P.ManageChannels|P.ManageRoles|P.ViewChannel|P.SendMessages|P.ReadMessageHistory|P.EmbedLinks,100);
  g.makeMember=(id=next(),bot=false,permissions=0n)=>{const held=new Collection([[g.id,roles.get(g.id)]]);if(bot)held.set(high.id,high);const m={id,user:{bot},guild:g,permissions:bits(permissions),roles:{cache:held,highest:{comparePositionTo:r=>100-r.position},async add(id){id=typeof id==='string'?id:id.id;g.ops.push(['add',m.id,id]);if(g.fail.add)throw Error('network');held.set(id,roles.get(id));return m;},async remove(id){id=typeof id==='string'?id:id.id;g.ops.push(['remove',m.id,id]);if(g.fail.remove)throw Error('network');held.delete(id);return m;}}};members.set(id,m);return m;};
  const me=g.makeMember(client.user.id,true,high.permissions.bitfield);
  g.makeMember(g.ownerId,false,P.Administrator);
  g.roles={cache:roles,async fetch(id){if(!id)return roles;return roles.get(id)||null;},async create(p){g.ops.push(['role.create']);if(g.fail.role403)throw Object.assign(Error('forbidden'),{status:403});const r=role(next(),p.name);g.logs.set(next(),{reason:p.reason,executorId:client.user.id,targetId:r.id,action:30});if(g.fail.roleLost){g.fail.roleLost=false;throw Error('lost role response');}return r;}};
  const missing=id=>Object.assign(Error('missing member'),{code:10007});
  g.members={cache:members,async fetch(value){const id=typeof value==='string'?value:value.user;const m=members.get(id);if(!m)throw missing(id);return m;},async fetchMe(){return me;}};
  g.channels={cache:channels,async fetch(id){return id?channels.get(id)||null:channels;},async create(p){g.ops.push(['channel.create']);if(g.fail.channel429)throw Object.assign(Error('rate limit'),{status:429,retry_after:1});const ch=g.makeChannel(p);g.logs.set(next(),{reason:p.reason,executorId:client.user.id,targetId:ch.id,action:10});if(g.fail.channelLost){g.fail.channelLost=false;throw Error('lost channel response');}return ch;}};
  g.makeChannel=(p={})=>{const ch={id:next(),guild:g,guildId:g.id,name:p.name||'category',type:p.type??ChannelType.GuildCategory,parentId:p.parent??null,topic:p.topic||null,permissionsLocked:false,deleted:false,
    permissionOverwrites:{cache:new Collection(),async set(values){g.ops.push(['overwrites.set',ch.id]);this.cache=new Collection(values.map(v=>[v.id,{...v,allow:bits(v.allow||[]),deny:bits(v.deny||[])}]));return ch;},async delete(id){g.ops.push(['overwrite.delete',id]);this.cache.delete(id);return ch;}},
    async setPosition(position){g.ops.push(['channel.position',ch.id,position]);ch.rawPosition=position;return ch;},
    async setParent(id,options){g.ops.push(['channel.parent',id]);if(options.lockPermissions!==false)throw Error('Would inherit public category');ch.parentId=id;return ch;},async setName(name){g.ops.push(['channel.name',ch.id]);ch.name=name;return ch;},
    permissionsFor(m){if(m.permissions.has(P.Administrator))return bits(PermissionsBitField.All);if(ch.type===ChannelType.GuildCategory)return bits([P.ViewChannel,P.ManageChannels]);let value=m.permissions.bitfield;const everyone=ch.permissionOverwrites.cache.get(g.id);if(everyone)value=(value&~everyone.deny.bitfield)|everyone.allow.bitfield;let deny=0n,allow=0n;for(const id of m.roles.cache.keys())if(id!==g.id){const o=ch.permissionOverwrites.cache.get(id);if(o){deny|=o.deny.bitfield;allow|=o.allow.bitfield;}}value=(value&~deny)|allow;const own=ch.permissionOverwrites.cache.get(m.id);if(own)value=(value&~own.deny.bitfield)|own.allow.bitfield;return bits(value);}};
    for(const v of p.permissionOverwrites||[])ch.permissionOverwrites.cache.set(v.id,{...v,allow:bits(v.allow||[]),deny:bits(v.deny||[])});channels.set(ch.id,ch);return ch;};
  g.fetchAuditLogs=async({type})=>{if(g.fail.audit)throw Error('audit forbidden');return{entries:g.logs.filter(e=>e.action===type)}};
  g.me=me;g.removeMember=id=>members.delete(id);return g;
}
