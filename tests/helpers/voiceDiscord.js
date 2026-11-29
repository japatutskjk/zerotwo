import {Collection, GatewayIntentBits, IntentsBitField, ChannelType} from 'discord.js';
import {scoreboardGuild} from './scoreboardDiscord.js';
export function voiceGuild() {
  const g=scoreboardGuild();g.shardId=0;g.available=true;
  g.client.options={intents:new IntentsBitField([GatewayIntentBits.Guilds,GatewayIntentBits.GuildVoiceStates])};
  g.connected=true;g.client.isReady=()=>g.connected;g.voiceStates={cache:new Collection()};
  g.voiceChannel=()=>g.makeChannel({type:ChannelType.GuildVoice});
  g.connect=(id,ch)=>{const old=g.voiceStates.cache.get(id)||{id,guild:g,channelId:null};const next={id,guild:g,channelId:ch?.id||null,member:g.members.cache.get(id)};if(ch)g.voiceStates.cache.set(id,next);else g.voiceStates.cache.delete(id);g.client.emit('voiceStateUpdate',old,next);};
  return g;
}
