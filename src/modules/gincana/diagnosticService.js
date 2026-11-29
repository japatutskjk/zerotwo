import fs from 'node:fs';
import path from 'node:path';
import {GatewayIntentBits,PermissionFlagsBits as P,ChannelType,version} from 'discord.js';
import {dataDirectory} from '../../services/jsonStore.js';
import {readEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {getEvent} from '../../services/gincanaService.js';
import {memberIntents} from './memberIntents.js';
import {voiceIntents} from './voiceObserver.js';
import {readData,verifyData} from './verifyService.js';
import {verifyBackup} from './backupService.js';
import {verifyEvidenceFiles} from './evidenceBackup.js';
import {verifyArchiveFiles} from './recognitionFiles.js';

// Discord's official status-code table and channel docs, checked 2026-11-15.
export const API_CAPACITY={roles:250,channels:500,categoryChildren:50,overwrites:1000};
export const diagnosticIntents=()=>['Guilds','GuildMessages','MessageContent',...(memberIntents().length?['GuildMembers']:[]),...(voiceIntents().length?['GuildVoiceStates']:[])];
export function storageDiagnostic(directory=dataDirectory(),{now=Date.now()}={}) {
  const result={ok:false,events:0,errors:0,warnings:0,evidence:'não verificada',archives:'não verificados',activeBytes:0,journals:[],backups:{valid:0,invalid:0,lastVerifiedAt:null},lock:'ausente'};
  try{const data=readData(directory),v=verifyData(data);result.ok=v.ok;result.events=v.events;result.errors=v.errors.length;result.warnings=v.warnings.length;
    if(v.ok){for(const [name,verify] of [['evidence',verifyEvidenceFiles],['archives',verifyArchiveFiles]])try{result[name]=`${verify(directory,data).length} arquivos verificados`;}catch{result[name]='inconsistentes/indisponíveis';result.ok=false;result.errors++;}}
  }catch{result.errors++;}
  for(const name of ['config.json','gincanas.json'])try{result.activeBytes+=fs.statSync(path.join(directory,name)).size;}catch{}
  result.largeFile=result.activeBytes>5*1024*1024;
  for(const name of ['.migration-journal.json','.restore-journal.json'])if(fs.existsSync(path.join(directory,name)))result.journals.push(name);
  if(result.journals.length){result.ok=false;result.warnings++;}
  const lock=path.join(directory,'.writer.lock');if(fs.existsSync(lock))try{const v=JSON.parse(fs.readFileSync(lock,'utf8'));result.lock=v.pid===process.pid?'processo atual':'outro processo/estado não confirmado';}catch{result.lock='inválido';result.ok=false;result.errors++;}
  const backups=path.join(directory,'backups');if(fs.existsSync(backups))for(const entry of fs.readdirSync(backups,{withFileTypes:true}).filter(v=>v.isDirectory()&&!v.isSymbolicLink()))try{const {manifest,data}=verifyBackup(path.join(backups,entry.name));if(!verifyData(data).ok)throw Error();result.backups.valid++;const at=Date.parse(manifest.createdAt);if(Number.isFinite(at)&&at<=now&&at>(Date.parse(result.backups.lastVerifiedAt)||0))result.backups.lastVerifiedAt=new Date(at).toISOString();}catch{result.backups.invalid++;}
  if(!result.backups.valid||result.backups.invalid)result.warnings++;
  return result;
}
export function offlineDiagnostic(directory=dataDirectory()) {
  const names=diagnosticIntents();return {node:process.version,discordjs:version,mode:'OFFLINE — Discord/Portal não homologados',prefix:'zero.',intents:names.map(name=>({name,bit:GatewayIntentBits[name],privileged:['MessageContent','GuildMembers'].includes(name)})),guildMembers:names.includes('GuildMembers'),voiceAttendance:names.includes('GuildVoiceStates'),automations:{scheduler:'implementado; depende de configuração e bot conectado',games:'implementados; abertura explícita',outbox:'implementada; efeitos dependem de permissões',members:names.includes('GuildMembers')?'intent solicitado; Portal não verificado':'degradado; opt-in KYOTA_GUILD_MEMBERS_INTENT=true e Portal',voice:names.includes('GuildVoiceStates')?'intent solicitado; regras e gateway ainda precisam de validação':'desativada por KYOTA_VOICE_ENABLED=false'},storage:storageDiagnostic(directory),portal:'NÃO VERIFICADO: execução offline, sem credenciais',dataLocation:'KYOTA_DATA_DIR pode ficar fora do OneDrive; nenhum arquivo movido.'};
}
export async function guildDiagnostic(guild,{now=Date.now()}={}) {
  const checks=[],config=readGincanaConfig(guild.id),add=(code,state,detail)=>checks.push({code,state,detail});
  for(const name of ['Guilds','GuildMessages','MessageContent','GuildMembers','GuildVoiceStates'])add(name,guild.client.options?.intents?.has(GatewayIntentBits[name])?'requested':'degraded',name==='GuildMembers'?'Saídas dependem também de autorização no Portal.':name==='MessageContent'?'Prefixo depende também de autorização no Portal.':'Intent do cliente; não comprova disponibilidade do gateway.');
  add('gateway',guild.client.isReady?.()&&guild.available!==false?'ok':'degraded','Sem contabilizar tempo offline.');
  let me;try{me=await guild.members.fetchMe({force:true});}catch{add('bot_member','error','Não foi possível consultar as permissões atuais.');}
  if(me)for(const name of ['ManageRoles','ManageChannels','ViewChannel','SendMessages','ReadMessageHistory','EmbedLinks','ViewAuditLog'])add(name,me.permissions.has(P[name])?'ok':'degraded',name==='ViewAuditLog'?'Necessário para reconciliar criações com resposta perdida.':'Permissão global; cada canal ainda é verificado separadamente.');
  let roles,channels;try{roles=await guild.roles.fetch();}catch{add('roles','error','Consulta indisponível; capacidade/hierarquia não comprovadas.');}try{channels=await guild.channels.fetch();}catch{add('channels','error','Consulta indisponível; capacidade/overwrites não comprovados.');}
  if(roles)add('role_capacity',roles.size<API_CAPACITY.roles?'ok':'error',`${roles.size}/${API_CAPACITY.roles} cargos; limite consultivo, API pode recusar antes.`);
  if(channels){const normal=[...channels.values()].filter(c=>c&&!c.isThread?.());add('channel_capacity',normal.length<API_CAPACITY.channels?'ok':'error',`${normal.length}/${API_CAPACITY.channels} canais fora de threads.`);
    if(config.teamProvisioning.categoryId){const category=channels.get(config.teamProvisioning.categoryId),children=normal.filter(c=>c.parentId===config.teamProvisioning.categoryId).length;add('category',category?.type===ChannelType.GuildCategory&&children<API_CAPACITY.categoryChildren?'ok':'error',`${children}/${API_CAPACITY.categoryChildren} filhos; categoria deve existir e ter acesso.`);}
  }
  const events=readEvents(guild.id),current=getEvent(guild.id);
  for(const e of events)for(const t of e.teams){if(roles&&t.roleId){const role=roles.get(t.roleId);add('team_role',role&&role.permissions.bitfield===0n&&!role.managed&&role.id!==guild.id&&me?.roles.highest.comparePositionTo(role)>0?'ok':'error',`Equipe #${t.number}: cargo, zero permissões e hierarquia.`);}if(channels&&t.textChannelId){const ch=channels.get(t.textChannelId),everyone=ch?.permissionOverwrites?.cache.get(guild.id);add('team_channel',ch?.guildId===guild.id&&ch.type===ChannelType.GuildText&&everyone?.deny.has(P.ViewChannel)&&me&&ch.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.ReadMessageHistory])?'ok':'error',`Equipe #${t.number}: existência, privacidade básica e acesso do bot; sincronizar confere vínculos individuais.`);if(ch)add('overwrite_capacity',ch.permissionOverwrites.cache.size<API_CAPACITY.overwrites?'ok':'error',`${ch.permissionOverwrites.cache.size}/${API_CAPACITY.overwrites} sobrescritas no canal.`);}}
  const bound=[config.publicationChannelId,config.auditChannelId,config.errorChannelId,config.rankingChannelId,config.missionChannelId,config.registration.channelId,config.recognition.hallChannelId].filter(Boolean);
  if(channels&&me)for(const id of new Set(bound)){const ch=channels.get(id);add('publication_channel',ch?.guildId===guild.id&&[ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type)&&ch.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks])?'ok':'error','Canal configurado: existência/tipo/permissões atuais.');}
  const outbox=events.flatMap(e=>e.outbox||[]),jobs=events.flatMap(e=>e.scheduledJobs||[]),summary=items=>Object.fromEntries([...new Set(items.map(v=>v.status))].map(status=>[status,items.filter(v=>v.status===status).length]));
  return {at:new Date(now).toISOString(),checks,enabled:config.enabled,maintenance:!!current?.emergency?.active,eventStatus:current?.status||'sem edição',outbox:summary(outbox),jobs:summary(jobs),schedulerEnabled:config.scheduler.enabled,lastScoreboardSuccess:current?.scoreboard?.lastSuccessAt||null,scoreboardPending:!!current?.scoreboard?.pendingError,storage:storageDiagnostic(),note:'Leitura somente. Portal e experiência desktop/celular ainda exigem homologação. Administrator global continua vendo canais privados.'};
}
