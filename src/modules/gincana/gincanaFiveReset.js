import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {atomicWriteJson} from '../../services/jsonStore.js';
import {createBackup,verifyBackup,digest,names} from './backupService.js';
import {verifyData,readData} from './verifyService.js';

const journalName='.five-reset-journal.json';
const requestName='.five-reset-request.json',receiptName='.five-reset-receipt.json';
export function recoverFiveReset(directory){
 const file=path.join(directory,journalName);if(!fs.existsSync(file))return false;
 const journal=JSON.parse(fs.readFileSync(file,'utf8'));
 const backup=fs.realpathSync(journal.backup),root=fs.realpathSync(path.join(directory,'backups'));
 if(path.dirname(backup)!==root)throw Error('Backup do reset está fora do diretório esperado.');verifyBackup(backup);
 for(const name of names)if(digest(JSON.stringify(journal.data?.[name]))!==journal.hashes?.[name])throw Error('Journal do reset inválido.');
 const checked=verifyData(journal.data);if(!checked.ok)throw Error(checked.errors.join('; '));
 for(const name of names)atomicWriteJson(path.join(directory,name),journal.data[name]);
 if(!verifyData(readData(directory)).ok)throw Error('Verificação do reset falhou. O journal foi preservado.');
 if(journal.report)atomicWriteJson(path.join(directory,receiptName),{...journal.report,completedAt:new Date().toISOString()});fs.unlinkSync(file);return true;
}
// O chamador precisa possuir a trava exclusiva. Nenhuma API do Discord é chamada.
export function resetFiveData(directory,{dryRun=true,requestId=randomUUID()}={}){
 if(fs.existsSync(path.join(directory,journalName)))throw Error('Existe reset incompleto. Recupere o journal antes de repetir.');
 const data=readData(directory),checked=verifyData(data);if(!checked.ok)throw Error(checked.errors.join('; '));
 const guilds=[...new Set([...Object.keys(data['config.json']),...Object.keys(data['gincanas.json'])])];
 const counts={guilds:guilds.length,gincanas:Object.values(data['gincanas.json']).reduce((n,list)=>n+list.length,0),teams:Object.values(data['gincanas.json']).flat().reduce((n,e)=>n+(e.teams?.length||0)+(e.deletedTeams?.length||0),0)};
 if(dryRun)return {dryRun:true,...counts,configurationsPreserved:true,discordResourcesPreserved:true};
 const backup=createBackup(directory,{label:'antes-reformulacao-cinco',pinned:true});verifyBackup(backup);
 for(const gid of guilds){data['gincanas.json'][gid]=[];data['config.json'][gid]??={};data['config.json'][gid].gincana={...(data['config.json'][gid].gincana||{}),activeEventId:null,gincanaFlowVersion:1};}
 const result=verifyData(data);if(!result.ok)throw Error(result.errors.join('; '));
 const report={requestId,dryRun:false,backup,...counts,configurationsPreserved:true,discordResourcesPreserved:true};
 atomicWriteJson(path.join(directory,journalName),{backup,data,report,hashes:Object.fromEntries(names.map(n=>[n,digest(JSON.stringify(data[n]))]))});recoverFiveReset(directory);return report;
}
export function queueFiveReset(directory){const file=path.join(directory,requestName);if(fs.existsSync(file))return JSON.parse(fs.readFileSync(file,'utf8'));const request={version:1,id:randomUUID(),requestedAt:new Date().toISOString(),scope:'all-guilds',reason:'Reformulação autorizada pelo proprietário: gincana única e cinco equipes.'};atomicWriteJson(file,request);return request;}
export function applyQueuedFiveReset(directory,lease){
 const file=path.join(directory,requestName);if(!fs.existsSync(file))return null;
 if(!lease?.record?.nonce||JSON.parse(fs.readFileSync(path.join(directory,'.writer.lock'),'utf8')).nonce!==lease.record.nonce)throw Error('A limpeza pendente exige a trava exclusiva da instância.');
 const request=JSON.parse(fs.readFileSync(file,'utf8'));if(request.version!==1||request.scope!=='all-guilds'||typeof request.id!=='string'||!request.id)throw Error('Pedido de reset inválido.');
 const receipt=fs.existsSync(path.join(directory,receiptName))?JSON.parse(fs.readFileSync(path.join(directory,receiptName),'utf8')):null;
 const result=receipt?.requestId===request.id?receipt:resetFiveData(directory,{dryRun:false,requestId:request.id});fs.unlinkSync(file);return result;
}
