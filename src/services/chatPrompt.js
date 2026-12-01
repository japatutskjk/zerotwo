import {reportCommandError} from './errorReporter.js';
import { MessageFlags } from 'discord.js';
const pending = new Set();
export async function askInChat(interaction, text, apply) {
  const key = `${interaction.guildId}:${interaction.channelId}:${interaction.user.id}`;
  // A deferred component update owns the preview. Keep prompts in a separate private reply.
  const separate = (interaction.deferred || interaction.replied) && !interaction.ephemeral;
  const sendPrompt = body => separate ? interaction.followUp(body) : interaction.deferred ? interaction.editReply({content:body.content}) : interaction.reply(body);
  let prompt;
  const editPrompt = body => separate ? interaction.webhook.editMessage(prompt.id, body) : interaction.editReply(body);
  if (pending.has(key)) return sendPrompt({ content: 'Você já tem uma solicitação aberta neste canal. Responda ou espere 10 minutos.', flags: MessageFlags.Ephemeral });
  pending.add(key);
  let collector;
  try {
    collector = interaction.channel.createMessageCollector({ filter: message => message.author.id === interaction.user.id && !message.author.bot && !message.content.startsWith('zero.'), max: 1, time: 600_000 });
    const result = new Promise(resolve => {
      collector.once('collect', message => resolve(message));
      collector.once('end', collected => { if (!collected.size) resolve(null); });
    });
    prompt = await sendPrompt({ content: `${text}\nVocê tem 10 minutos. A resposta no chat é pública; tentarei apagá-la se tiver permissão. Envie \`cancelar\` para cancelar.`, flags: MessageFlags.Ephemeral });
    const message = await result;
    if (!message) return await editPrompt({ content: 'Tempo esgotado. Clique novamente para tentar.' });
    const input = message.content.trim();
    if (input.toLowerCase() === 'cancelar') {if(message.deletable)await message.delete().catch(()=>{});return await editPrompt({ content: 'Operação cancelada.' });}
    let confirmation;try{confirmation=await apply(input,message);}finally{if(message.deletable)await message.delete().catch(()=>{});}
    await editPrompt({ content: confirmation || 'Atualizado!', allowedMentions: { parse: [] } });
  } catch (error) {
    void reportCommandError(error,interaction,{action:'chat_prompt'});
    if (!separate || prompt) await editPrompt({ content: error.publicMessage || 'Não foi possível concluir. Confira o valor enviado e tente novamente.', allowedMentions: { parse: [] } }).catch(() => {});
  } finally { collector?.stop('finished'); pending.delete(key); }
}
export function userError(message) { const error = new Error(message); error.publicMessage = message; return error; }
