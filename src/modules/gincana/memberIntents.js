import { GatewayIntentBits } from 'discord.js';

// Explicit opt-in after enabling the privileged intent in the Developer Portal.
export const memberIntents = () => process.env.KYOTA_GUILD_MEMBERS_INTENT === 'true' ? [GatewayIntentBits.GuildMembers] : [];
