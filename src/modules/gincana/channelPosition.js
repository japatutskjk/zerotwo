import {ChannelType} from 'discord.js';

export async function positionCreatedChannel(guild, channel) {
  if (!guild.channels.setPositions) {
    if (channel.parentId) await (await guild.channels.fetch(channel.parentId))?.setPosition(0);
    await channel.setPosition(0);
    return;
  }
  const channels = [...(await guild.channels.fetch()).values()].filter(Boolean);
  const positions = [];
  function moveFirst(target, siblings) {
    siblings.sort((a,b) => a.rawPosition - b.rawPosition || a.id.localeCompare(b.id));
    [target, ...siblings.filter(item => item.id !== target.id)].forEach((item, position) => {
      positions.push({channel:item.id, position});
    });
  }
  const category = channel.type === ChannelType.GuildCategory ? channel : channels.find(item => item.id === channel.parentId);
  if (category) moveFirst(category, channels.filter(item => item.type === ChannelType.GuildCategory));
  if (channel !== category) moveFirst(channel, channels.filter(item => item.parentId === channel.parentId && item.type !== ChannelType.GuildCategory && !item.isThread?.()));
  await guild.channels.setPositions(positions);
}
