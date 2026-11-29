export default {
  name: 'ping',
  async execute(message) {
    await message.reply({ content: 'Pong!', allowedMentions: { repliedUser: false, parse: [] } });
  },
};
