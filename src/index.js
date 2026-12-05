import {congratulate} from './services/marriage.js';
import {registerSlashCommands,handleSlashCommand} from './slashCommands.js';
import {flushStorage,closeStorage} from './services/cloud/runtime.js';
import {acknowledgeEnrollment} from './services/interactionAcknowledgement.js';
import {resetInProgress} from './modules/gincana/guildReset.js';
import {startNotifications} from './modules/gincana/notificationService.js';
import {withCommandAudit} from './services/commandAudit.js';
import {resolvePanelInteraction} from './services/panelPolicy.js';
import {withPermissionPreview} from './services/permissionPreview.js';
import {startFixedPanels} from './modules/gincana/fixedPanels.js';
import {ensureGuildDefaults} from './services/guildConfig.js';
import {startPanelUpdates} from './modules/gincana/session.js';
import {guidedError} from './modules/gincana/commandGuidance.js';
import {configureErrorReporting,reportCommandError,withCommandErrorContext} from './services/errorReporter.js';
import {privateError} from './services/panels.js';
import {operationalLog} from './services/logger.js';
import {startGames} from './modules/gincana/gameRuntime.js';
import {installVoiceObserver,voiceIntents} from './modules/gincana/voiceObserver.js';
import {startScheduler} from './modules/gincana/schedulerService.js';
import {startScoreboards} from './modules/gincana/scoreboardService.js';
import { Client, Events, GatewayIntentBits } from 'discord.js';
import { handlePrefixCommand, commands, parsePrefixCommand } from './prefixCommands.js';
import { handleGincanaInteraction } from './commands/utilitys/gincana.js';
import { handleConfigInteraction } from './commands/utilitys/config.js';
import { handleHelpInteraction } from './commands/utilitys/ajuda.js';
import { initializeData } from './modules/gincana/startup.js';
import{startOutbox}from'./modules/gincana/auditService.js';
import { installTeamListeners } from './modules/gincana/provisioningService.js';
import { memberIntents } from './modules/gincana/memberIntents.js';

const token = process.env.DISCORD_TOKEN?.trim();

if (!token || token === 'cole_seu_token_aqui') {
  console.error('Configure DISCORD_TOKEN no arquivo .env antes de iniciar o bot.');
  process.exit(1);
}

try {
  initializeData({ lock: true });
  await flushStorage();
} catch (error) {
  operationalLog('error','gincana.startup.failed',{error});console.error('Não foi possível preparar os dados. Confira os JSONs, permissões de escrita e se outra instância está aberta.');
  process.exit(1);
}

const client = new Client({
  // Ambiguous POST failures must return to the durable outbox before a retry.
  rest: { retries: 0 },
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    ...memberIntents(),
    ...voiceIntents(),
  ],
  allowedMentions: { parse: [] },
});
configureErrorReporting(client);
installTeamListeners(client);
const voiceObserver = installVoiceObserver(client);

client.once(Events.ClientReady, (readyClient) => {
  void registerSlashCommands(readyClient).catch(error=>reportCommandError(error,{client:readyClient},{command:'slash',action:'register'}));
  startPanelUpdates();
  console.log(`Bot conectado: ${readyClient.user.tag}`);
  console.log(`Servidores: ${readyClient.guilds.cache.size}`);
  for(const guild of readyClient.guilds.cache.values())try{ensureGuildDefaults(guild.id);}catch(error){void reportCommandError(error,{guild,client:readyClient},{command:'config',action:'guild_defaults'});}
  startScheduler(readyClient);
  void import('./modules/gincana/myrothOpeningQuiz.js').then(async m=>{await m.importMyrothQuiz(readyClient);m.importMyrothFestinha(readyClient);m.applyMyrothDisqualifications(readyClient);m.importMyrothTalentos(readyClient);m.importMyrothGreenDay(readyClient);}).catch(error=>reportCommandError(error,{client:readyClient},{command:'gincana',action:'quiz_abertura'}));
  startOutbox(readyClient);
  startFixedPanels(readyClient);startNotifications(readyClient);
  startScoreboards(readyClient);
  void import('./modules/gincana/roster.js').then(m=>m.startRosterSync(readyClient));
});

client.on(Events.GuildCreate,guild=>{try{ensureGuildDefaults(guild.id);}catch(error){void reportCommandError(error,{guild,client},{command:'config',action:'guild_defaults'});}});

client.on(Events.MessageCreate, async (message) => {
  const started=performance.now();
  const name=!message.author.bot && !message.webhookId && message.inGuild() && parsePrefixCommand(message.content)?.name;
  try {
    await handlePrefixCommand(message);
  } catch(error) {
    void reportCommandError(error,message);
    await message.reply({content:guidedError(error,message,{command:message.content?.match(/^zero\.([\w-]+)/)?.[1]||'gincana'}),allowedMentions:{parse:[],repliedUser:false}}).catch(failure=>{void reportCommandError(failure,message,{action:'error_response'});});
  } finally {
    if(commands.has(name)) operationalLog('info','command.prefix.'+name,{timings:{durationMs:Math.round(performance.now()-started)}});
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  const started=performance.now();
  const route=interaction.commandName || interaction.customId?.split(':',1)[0] || 'other';
  try {
    if(await congratulate(interaction)||await handleSlashCommand(interaction))return;
    interaction=resolvePanelInteraction(interaction);
    if(interaction.guildId&&resetInProgress(interaction.guildId)&&!interaction.customId?.startsWith('zr1:')){await interaction.reply({content:'Reset em andamento. Use zero.resetar para retomar.',flags:64});return;}
    await acknowledgeEnrollment(interaction);
    await withPermissionPreview(interaction,()=>withCommandAudit(interaction,{},()=>withCommandErrorContext(interaction,{},async()=>{if (!await handleHelpInteraction(interaction) && !await handleConfigInteraction(interaction)) await handleGincanaInteraction(interaction);})));
  } catch(error) {
    await privateError(interaction,error);
  } finally {
    operationalLog('info','command.interaction.'+route,{timings:{durationMs:Math.round(performance.now()-started)}});
  }
});

client.on(Events.Error, error => {
  void reportCommandError(error,{client},{command:'gateway'});
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    console.log('Encerrando o bot...');
    voiceObserver.stop();
    client.destroy();
    const deadline=setTimeout(()=>process.exit(1),15000);deadline.unref();
    try{await closeStorage();clearTimeout(deadline);process.exit(0);}catch{process.exit(1);}
  });
}

try {
  await client.login(token);
} catch (error) {
  if (/disallowed intents/i.test(error.message ?? '')) {
    console.error('O Discord recusou intents privilegiados. Confira Message Content e Guild Members no Developer Portal. Guild Members só é solicitado com KYOTA_GUILD_MEMBERS_INTENT=true; desative esse opt-in se não estiver autorizado. Depois inicie novamente.');
  } else if (error.code === 'TokenInvalid') {
    console.error('Token inválido. Confira DISCORD_TOKEN no arquivo .env.');
  } else {
    console.error('Não foi possível conectar ao Discord. Confira o token e a conexão com a internet.');
  }
  client.destroy();
  process.exitCode = 1;
}
