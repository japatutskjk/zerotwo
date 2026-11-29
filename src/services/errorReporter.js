import {identifyError} from './errorPatterns.js';
import {markCommandFailure,commandDescriptor} from './commandAudit.js';
import {readGincanaConfig} from './guildConfig.js';
import {validateSetupChannel} from '../modules/gincana/setupInfrastructure.js';
import fs from 'node:fs';
import path from 'node:path';
import {AsyncLocalStorage} from 'node:async_hooks';
import {randomUUID,createHash} from 'node:crypto';
import {dataDirectory} from './jsonStore.js';
import {redact,operationalLog} from './logger.js';
const context=new AsyncLocalStorage(),seen=new WeakMap(),recent=new Map();
let runtimeClient=null,tail=Promise.resolve(),pending=0;
export const configureErrorReporting=client=>{runtimeClient=client;};
const clean=(value,max=1200)=>redact(String(value??''))
 .replace(/((?:token|authorization|password|senha|api[_-]?key|secret)\s*[=:]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi,'$1[REDACTED]')
 .replace(/https?:\/\/[^\s]+/gi,'[URL OMITIDA]').replace(/```/g,'`\u200b``').slice(0,max);
const identity=value=>/^\d{17,20}$/.test(String(value||''))?String(value):null;
const label=value=>/^[\w-]{1,40}$/.test(String(value||''))?String(value):'desconhecido';
export function errorFields(error){const fields=[];const visit=(value,at='',depth=0)=>{if(!value||typeof value!=='object'||depth>12||fields.length>=20)return;if(Array.isArray(value._errors))for(const e of value._errors.slice(0,3))fields.push({field:clean(at||'payload',180),code:clean(e.code,80),message:clean(e.message,220)});for(const [key,v] of Object.entries(value)){if(key==='_errors')continue;visit(v,at?`${at}.${key}`:key,depth+1);}};visit(error?.rawError?.errors);return fields.slice(0,20);}
export function translateError(error,fields=errorFields(error)){
 const code=Number(error?.code),status=Number(error?.status);
 if(code===50035)return 'O Discord recusou o formato dos dados enviados. '+(fields.some(v=>/CUSTOM_ID.*DUPLICAT|DUPLICAT.*CUSTOM_ID/.test(v.code))?'Há componentes com identificadores repetidos. ': 'Confira os campos, identificadores e limites dos componentes. ')+(fields.length?'Campo(s): '+fields.slice(0,3).map(v=>v.field).join(', ')+'.':'Os detalhes do campo não vieram neste erro.');
 if(code===50013)return 'O bot não tem uma permissão necessária. Confira permissões do canal e hierarquia dos cargos.';
 if(code===50001)return 'O bot não consegue acessar o recurso solicitado. Confira canal, cargo e permissões.';
 if(code===50007)return 'O Discord não permitiu enviar mensagem privada para esse usuário. Verifique as configurações de mensagens diretas.';
 if(code===10062)return 'A interação expirou antes da resposta. Abra o painel novamente; o bot pode ter demorado para reconhecer o clique.';
 if(code===40060)return 'Esta interação já recebeu uma resposta inicial. O fluxo deve editar a resposta existente ou enviar uma mensagem adicional.';
 if([10003,10008,10011,10007].includes(code))return 'O canal, mensagem, cargo ou membro solicitado não existe mais ou está indisponível. Atualize o painel e confira o recurso.';
 if(status===429)return 'O Discord limitou temporariamente as requisições. Aguarde o intervalo de repetição e evite cliques repetidos.';
 if(['EPERM','EACCES','EBUSY'].includes(error?.code))return 'O sistema não conseguiu acessar ou gravar um arquivo. Confira permissões, bloqueio por outro programa e sincronização do OneDrive.';
 if(/timeout|timed out|ETIMEDOUT|ECONNRESET|ENOTFOUND/i.test(String(error?.code)+' '+String(error?.message)))return 'Houve falha de rede ou tempo de resposta esgotado. Confira conexão e disponibilidade do Discord.';
 if(error?.publicMessage)return 'O comando foi recusado por uma validação do bot. O motivo está no erro acima; nenhuma conclusão deve ser presumida.';
 if(error instanceof SyntaxError)return 'O bot encontrou dados ou uma estrutura com sintaxe inválida. Confira o arquivo/formato indicado sem publicar seu conteúdo.';
 if(error instanceof TypeError||error instanceof ReferenceError)return 'O código tentou usar um valor, propriedade ou referência inválida. É necessário corrigir o fluxo indicado no rastreamento.';
 return 'Ocorreu uma falha não classificada. O erro e a origem acima ajudam a identificar a causa; confira o registro local pelo ID.';
}
function save(record){const directory=path.join(dataDirectory(),'error-logs');fs.mkdirSync(directory,{recursive:true});if(fs.lstatSync(directory).isSymbolicLink())throw Error('Diretório de logs não pode ser symlink.');let part=0,file;do{file=path.join(directory,`errors-${record.at.slice(0,10)}-${part++}.jsonl`);}while(fs.existsSync(file)&&fs.statSync(file).size>5*1024*1024);if(fs.existsSync(file)&&fs.lstatSync(file).isSymbolicLink())throw Error('Arquivo de log não pode ser symlink.');fs.appendFileSync(file,JSON.stringify(record)+'\n','utf8');return true;}
function persist(record){try{return save(record);}catch(error){operationalLog('error','errors.storage.failed',{error});return false;}}
export function formatErrorDM(record){
 const pattern=record.pattern||identifyError({code:record.error.code,status:record.error.status,message:record.error.message}),unix=Math.floor(Date.parse(record.at)/1000);
 const header=`⚠️ Erro • zero.${record.command}${record.action?' / '+record.action:''}\n**Quem executou:** ${record.actorId?`<@${record.actorId}>`:'Sistema'}${record.actorName?' · '+clean(record.actorName,60):''}\n**Comando:** \`${clean(record.commandUsed||'zero.'+record.command,250)}\`${record.subjectId?'\n**Destinatário:** <@'+record.subjectId+'>':''}\nServidor: ${record.guildId||'DM'} · canal: ${record.channelId||'não informado'}\n`;
 const tail=`\n**Tradução / explicação:** ${clean(pattern.label,100)}\n**O que ocasionou:** ${clean(pattern.cause,230)}\n**Como solucionar:** ${clean(pattern.solution,430)}${pattern.known?'':'\n**Análise necessária:** peça para analisar o erro em código acima.'}\n-# <t:${unix}:F> · <t:${unix}:T>\n${record.localSaved?'Registro local: '+record.id:'Falha ao gravar o registro local.'}`;
 const body=JSON.stringify({name:record.error.name,code:record.error.code,status:record.error.status,message:record.error.message,fields:record.error.fields,trace:record.error.trace},null,2),limit=Math.max(250,1960-header.length-tail.length-18);
 return `${header}\`\`\`text\n${body.slice(0,limit)}\n\`\`\`${tail}`.slice(0,1990);
}
export function reportCommandError(error,source={},extra={}){
 try{
  markCommandFailure(error);
  const current=context.getStore()||{},original=source||current.source||{},client=original.client||original.guild?.client||current.source?.client||current.source?.guild?.client||runtimeClient;
  const operationId=String(original.id||current.source?.id||extra.operationId||'sem-id');
  if(error&&typeof error==='object'){let operations=seen.get(error);if(!operations){operations=new Map();seen.set(error,operations);}if(operations.has(operationId))return operations.get(operationId);const promise=perform(error,original,{...current.meta,...extra},client,operationId);operations.set(operationId,promise);if(operations.size>20)operations.delete(operations.keys().next().value);return promise;}
  return perform(new Error(clean(error)),original,{...current.meta,...extra},client,operationId);
 }catch(failure){operationalLog('error','errors.report.failed',{error:failure});return Promise.resolve(null);}
}
async function perform(error,source,meta,client,operationId){
 try{
  const pieces=String(source.customId||'').split(':'),family=pieces[0],command=meta.command||({config:'config',cfgview:'config',setup:'config',ajuda:'ajuda'}[family])||(family?'gincana':source.content?.match(/^zero\.([\w-]+)/)?.[1])||'desconhecido';
  const fields=errorFields(error),record={id:randomUUID(),at:new Date().toISOString(),kind:'command_error',command:label(command),action:source.customId?label(pieces[2]||pieces[1]):meta.action?label(meta.action):null,operationId:clean(operationId,100),guildId:identity(source.guildId||source.guild?.id),channelId:identity(source.channelId||source.channel?.id),actorId:identity(source.user?.id||source.author?.id||source.actorId||meta.actorId),subjectId:identity(meta.subjectId),actorName:clean(source.actorName||meta.actorName||source.member?.displayName||source.user?.username||source.author?.username||'',80),commandUsed:clean(commandDescriptor(source,{command,commandUsed:meta.commandUsed||source.commandUsed}),350),error:{name:clean(error.name||'Error',80),code:typeof error.code==='number'||typeof error.code==='string'?clean(error.code,80):null,status:Number.isInteger(error.status)?error.status:null,message:error instanceof SyntaxError?'SyntaxError: conteúdo inválido omitido para proteger dados privados.':clean(error.message||'Erro sem mensagem'),fields,trace:clean(String(error.stack||'').split('\n').filter(v=>/^\s+at /.test(v)).slice(0,4).join('\n'),650)},translation:clean(translateError(error,fields),650)};
  const pattern=identifyError(error);record.pattern={...pattern,label:clean(pattern.label,100),cause:clean(pattern.cause,230),solution:clean(pattern.solution,430)};
  record.localSaved=persist(record);operationalLog('error','command.failed',{error,guildId:record.guildId,operationId:record.operationId});
  await deliverGuildError(record,client);
  const ownerId=identity(process.env.OWNER_ID?.trim());
  if(!ownerId||!client?.users?.fetch){persist({id:record.id,at:new Date().toISOString(),kind:'error_delivery',status:!ownerId?'missing_owner':'client_unavailable'});return record;}
  const key=createHash('sha256').update(JSON.stringify([ownerId,record.guildId,record.command,record.action,record.error.code,record.error.message,fields])).digest('hex'),last=recent.get(key),now=Date.now();
  if(last&&now-last<60000){persist({id:record.id,at:record.at,kind:'error_delivery',status:'grouped_repeat'});return record;}recent.set(key,now);if(recent.size>2000)recent.delete(recent.keys().next().value);
  if(pending>=100){persist({id:record.id,at:record.at,kind:'error_delivery',status:'queue_full_local_saved'});return record;}
  pending++;const send=async()=>{try{const owner=await client.users.fetch(ownerId),message=await owner.send({content:formatErrorDM(record),allowedMentions:{parse:[]},nonce:createHash('sha256').update(record.id).digest('hex').slice(0,24),enforceNonce:true});persist({id:record.id,at:new Date().toISOString(),kind:'error_delivery',status:'sent',messageId:identity(message?.id)});}catch(failure){persist({id:record.id,at:new Date().toISOString(),kind:'error_delivery',status:'failed',code:typeof failure.code==='number'?failure.code:null});operationalLog('warn','errors.owner_dm.failed',{error:failure});}finally{pending--;}};
  const work=tail.then(send,send);tail=work.catch(()=>{});await work;return record;
 }catch(failure){operationalLog('error','errors.report.failed',{error:failure});return null;}
}
export function withCommandErrorContext(source,meta,fn){return context.run({source,meta},async()=>{try{return await fn();}catch(error){void reportCommandError(error,source,meta);throw error;}});}
export const flushErrorReports=()=>tail;

const guildRepeats=new Map();
export async function deliverGuildError(record,client){
 if(!record.guildId)return;
 const id=readGincanaConfig(record.guildId).errorChannelId;if(!id)return;
 const key=createHash('sha256').update(JSON.stringify([record.guildId,id,record.command,record.action,record.error.code,record.error.message])).digest('hex');
 const now=Date.now();if(now-(guildRepeats.get(key)||0)<60_000)return;
 guildRepeats.set(key,now);if(guildRepeats.size>2000)guildRepeats.delete(guildRepeats.keys().next().value);
 try{
  const guild=await client?.guilds?.fetch(record.guildId);if(!guild)throw Error('Servidor indisponível.');
  const channel=await validateSetupChannel(guild,'errors',id);
  const me=await guild.members.fetchMe({force:true});if(!channel.permissionsFor(me)?.has(['ViewChannel','SendMessages']))throw Error('Envio de logs indisponível.');
  await channel.send({content:formatErrorDM(record),allowedMentions:{parse:[]},nonce:createHash('sha256').update('guild:'+record.id).digest('hex').slice(0,24),enforceNonce:true});
  persist({id:record.id,at:new Date().toISOString(),kind:'guild_error_delivery',status:'sent',guildId:record.guildId});
 }catch(failure){persist({id:record.id,at:new Date().toISOString(),kind:'guild_error_delivery',status:'failed',code:typeof failure.code==='number'?failure.code:null});}
}
