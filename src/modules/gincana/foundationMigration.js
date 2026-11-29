import {verifyData} from './verifyService.js';
import fs from'node:fs';import path from'node:path';import{migrateEvent}from'./migration.js';import{validateEvents}from'./integrity.js';import{atomicWriteJson}from'../../services/jsonStore.js';import{createBackup,recoverRestore,names,digest}from'./backupService.js';
export function planMigration(directory){
 const data=Object.fromEntries(names.map(name=>{const file=path.join(directory,name);return[name,fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')):{}];}));const checked=verifyData(data);if(!checked.ok)throw Error(checked.errors.join('; '));const before=JSON.stringify(data);
 for(const value of Object.values(data['config.json']))if(value?.gincana){if(value.gincana.schemaVersion>2)throw Error('Schema de configuração futuro não suportado.');value.gincana.schemaVersion=2;value.gincana.foundationVersion=1;value.gincana.commandChannels??={mode:'all',ids:[]};value.gincana.publicationChannelId??=null;value.gincana.auditChannelId??=null;value.version??=0;}
 for(const [guildId,events]of Object.entries(data['gincanas.json'])){if(!Array.isArray(events))throw Error('Formato de eventos inválido.');for(const event of events){if(event.schemaVersion>2)throw Error('Schema de evento futuro não suportado.');migrateEvent(event);}validateEvents(events,[],guildId);}
 return{data,changed:before!==JSON.stringify(data)};
}
export function migrateData(directory,{dryRun=true}={}){
 if(!dryRun)recoverRestore(directory);const plan=planMigration(directory);if(dryRun||!plan.changed)return{dryRun,changed:plan.changed};
 const backup=createBackup(directory,{label:'pre-v2-foundation'});
 // Journal recuperável também cobre a migração dos dois arquivos: nunca alegar rename distribuído.
 const {data}=plan;atomicWriteJson(path.join(directory,'.migration-journal.json'),{data,hashes:Object.fromEntries(names.map(name=>[name,digest(JSON.stringify(data[name]))]))});for(const name of names)atomicWriteJson(path.join(directory,name),data[name]);fs.unlinkSync(path.join(directory,'.migration-journal.json'));return{dryRun:false,changed:true,backup};
}
export function recoverMigration(directory){const file=path.join(directory,'.migration-journal.json');if(!fs.existsSync(file))return false;const journal=JSON.parse(fs.readFileSync(file,'utf8')),data=journal.data;for(const name of names)if(!data?.[name]||digest(JSON.stringify(data[name]))!==journal.hashes?.[name])throw Error('Journal de migração inválido.');const checked=verifyData(data);if(!checked.ok)throw Error(checked.errors.join('; '));for(const [guild,events]of Object.entries(data['gincanas.json']))validateEvents(events,[],guild);for(const name of names)atomicWriteJson(path.join(directory,name),data[name]);fs.unlinkSync(file);return true;}
