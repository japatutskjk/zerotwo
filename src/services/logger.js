// Operational logs deliberately exclude message bodies, reasons, stack and REST payloads.
export function redact(value) {
  let text=String(value??'');
  for(const secret of [process.env.DISCORD_TOKEN,process.env.OPENAI_API_KEY,process.env.DATABASE_URL,process.env.SUPABASE_ADMIN_DATABASE_URL,process.env.SUPABASE_SECRET_KEY,process.env.ZERO_TWO_DB_PASSWORD].filter(v=>v&&v.length>=8))text=text.replaceAll(secret,'[REDACTED]');
  return text.replace(/postgres(?:ql)?:\/\/[^\s\"']+/gi,'[REDACTED_DATABASE_URL]').replace(/sb_secret_[A-Za-z0-9_-]+/g,'[REDACTED]').replace(/(?:Bot|Bearer)\s+[^\s"']+/gi,'[REDACTED]')
    .replace(/(?:mfa\.[\w-]{20,}|[\w-]{20,}\.[\w-]{5,}\.[\w-]{20,})/g,'[REDACTED]');
}
export function operationalLog(level,event,{error,guildId,operationId,timings}={},sink=console) {
  const record={at:new Date().toISOString(),level:['error','warn','info'].includes(level)?level:'error',event:redact(event).slice(0,100)};
  if(guildId&&/^\d{17,20}$/.test(guildId))record.guildId=guildId;
  if(operationId)record.operationId=redact(operationId).slice(0,100);
  if(timings)record.timings={persistenceMs:timings.persistenceMs,discordRestMs:timings.discordRestMs,...(Number.isFinite(timings.durationMs)?{durationMs:timings.durationMs}:{})};
  if(event==='discord.rest.slow'&&timings)record.message=`discord.rest.slow persistenceMs=${timings.persistenceMs} discordRestMs=${timings.discordRestMs??'pending'}`;
  if(error){record.error={name:['Error','TypeError','SyntaxError','RangeError','DiscordAPIError','HTTPError'].includes(error.name)?error.name:'Error'};if(Number.isSafeInteger(Number(error.code))&&String(error.code).length<=8)record.error.code=Number(error.code);if(Number.isInteger(error.status)&&error.status>=100&&error.status<=599)record.error.status=error.status;}
  (sink[record.level]||sink.error).call(sink,JSON.stringify(record));return record;
}
