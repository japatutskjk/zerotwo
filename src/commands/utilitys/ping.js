import { escapeMarkdown, MessageFlags } from 'discord.js';
import { container, separator, text } from '../../services/panels.js';
import { emoji } from '../../services/emojis.js';
import { sendPingResponse } from '../../services/cloud/runtime.js';

function milliseconds(value) {
  return Number.isFinite(value) && value >= 0 ? Math.round(value) + ' ms' : 'indisponível';
}

export default {
  name: 'ping',
  async execute(message) {
    const gateway = message.client.ws.shards?.get(message.guild?.shardId)?.ping ?? message.client.ws.ping;
    const box = container('## ' + emoji('raio') + ' Ping da Zero Two');
    separator(box).addTextDisplayComponents(text(emoji('on') + ' **Conexão com o Discord** · ' + milliseconds(gateway)));
    const reply = await sendPingResponse(() => message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [box],
      allowedMentions: { parse: [], repliedUser: false },
    }));
    const elapsed = reply.createdTimestamp - message.createdTimestamp;
    box.addTextDisplayComponents(
      text(emoji('despertadorrosa') + ' **Do comando à resposta** · ' + milliseconds(elapsed)),
      text('-# Comando executado por: ' + escapeMarkdown(message.author.username)),
    );
    await sendPingResponse(() => reply.edit({ components: [box], allowedMentions: { parse: [] } }));
  },
};
