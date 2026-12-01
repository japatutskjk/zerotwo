import {isDataQuery,withQueryFeedback} from './services/queryFeedback.js';
import {resetInProgress} from './modules/gincana/guildReset.js';
import {withCommandAudit} from './services/commandAudit.js';
import {withCommandErrorContext} from './services/errorReporter.js';
import {withPermissionPreview} from './services/permissionPreview.js';
import { readdir } from 'node:fs/promises';

export const PREFIX = 'zero.';
export const commands = new Map();

async function loadCommands(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const location = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.isDirectory()) await loadCommands(location);
    else if (entry.name.endsWith('.js')) {
      const { default: command } = await import(location.href);
      if (!command?.name || typeof command.execute !== 'function') throw new Error(`Comando inválido: ${entry.name}`);
      if (commands.has(command.name)) throw new Error(`Comando duplicado: ${command.name}`);
      commands.set(command.name, command.execute);
    }
  }
}

await loadCommands(new URL('./commands/', import.meta.url));

export function parsePrefixCommand(content) {
  if (!content.startsWith(PREFIX)) return null;
  const body = content.slice(PREFIX.length);
  if (!body || /^\s/.test(body)) return null;
  const [name, ...args] = body.trim().split(/\s+/);
  return { name: name.toLowerCase(), args };
}

export async function handlePrefixCommand(message) {
  if (message.author.bot || message.webhookId || !message.inGuild()) return;
  const parsed = parsePrefixCommand(message.content);
  if(!parsed){if(message.content==='zero.'||message.content.startsWith('zero,'))await message.reply({content:'Use o prefixo `zero.`. Exemplos: `zero.ajuda` e `zero.config automatica`.',allowedMentions:{parse:[],repliedUser:false}});return;}
  if(isDataQuery(parsed))return withQueryFeedback(message,source=>dispatch(source,parsed));
  return dispatch(message,parsed);
}

async function dispatch(message,parsed){
  if(parsed.name!=='resetar'&&resetInProgress(message.guildId)){await message.reply({content:'Reset em andamento. Use zero.resetar para retomar a limpeza.',allowedMentions:{parse:[]}});return;}
  const command = commands.get(parsed.name);
  if (command) await withPermissionPreview(message,()=>withCommandAudit(message,{command:parsed.name},()=>withCommandErrorContext(message,{command:parsed.name},()=>command(message, parsed.args))));else await message.reply({content:'Comando não reconhecido. Use `zero.ajuda` para consultar ou `zero.config automatica` para configurar (somente administradores).',allowedMentions:{parse:[],repliedUser:false}});
}
