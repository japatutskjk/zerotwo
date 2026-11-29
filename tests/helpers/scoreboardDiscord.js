import {Collection,ChannelType} from 'discord.js';
import {mockGuild} from './discordTeams.js';
let serial=800000000000000000n;
export const nextId=()=>String(++serial);
export function scoreboardGuild(){
 const g=mockGuild();g.client.guilds={cache:new Collection([[g.id,g]])};g.scoreboardCalls=[];g.boardFail={};
 g.textChannel=()=>{
  const ch=g.makeChannel({type:ChannelType.GuildText}),messages=new Collection();ch.sent=[];ch.messages={fetch:async value=>{
   if(g.boardFail.fetch403)throw Object.assign(Error('permission denied'),{status:403});
   if(typeof value==='object')return g.boardFail.hideMessages?new Collection():new Collection([...messages].slice(-100));
   if(!messages.has(value))throw Object.assign(Error('unknown message'),{code:10008,status:404});return messages.get(value);
  },cache:messages};
  ch.send=async options=>{
   g.scoreboardCalls.push({type:'send',channelId:ch.id,options});
   if(g.boardFail.send403)throw Object.assign(Error('permission denied'),{status:403});
   if(g.boardFail.send429)throw Object.assign(Error('rate limited'),{status:429,retry_after:3});
   const m={id:nextId(),channelId:ch.id,author:{id:g.client.user.id},components:options.components||[],embeds:(options.embeds||[]).map(e=>e.toJSON?.()||e),async edit(p){
    g.scoreboardCalls.push({type:'edit',messageId:m.id,options:p});if(g.boardFail.edit403)throw Object.assign(Error('permission denied'),{status:403});
    if(g.holdEdit){g.holdEdit=false;g.enteredEdit?.();await new Promise(resolve=>g.releaseEdit=resolve);}
    Object.assign(m,p);return m;
   },async pin(){if(g.boardFail.pin403)throw Object.assign(Error('permission denied'),{status:403});m.pinned=true;return m;}};
   messages.set(m.id,m);ch.sent.push(m);
   if(g.boardFail.lostSend){g.boardFail.lostSend=false;throw Error('network response lost');}return m;
  };
  const hooks=new Collection();ch.webhooks=hooks;ch.fetchWebhooks=async()=>hooks;
  ch.createWebhook=async options=>{g.ops.push(['webhook.create']);if(g.hookFail?.create403)throw Object.assign(Error('forbidden'),{status:403});const id=nextId(),hook={id,type:1,applicationId:g.client.user.id,owner:{id:g.client.user.id},channelId:ch.id,token:'fixture-webhook-secret-not-a-real-token',send:async options=>{try{return await ch.send(options);}finally{const post=ch.sent.at(-1);if(post){post.webhookId=id;post.author={id};}}}};hooks.set(id,hook);g.logs.set(nextId(),{reason:options.reason,executorId:g.client.user.id,targetId:id,action:50});if(g.hookFail?.lostCreate){g.hookFail.lostCreate=false;throw Error('lost webhook response');}return hook;};
  return ch;
 };return g;
}
export function messageText(message){const scan=c=>{const raw=c.toJSON?.()||c;return[raw.content||'',...(raw.components||[]).map(scan)].join('\n')};return(message.components||[]).map(scan).join('\n');}
