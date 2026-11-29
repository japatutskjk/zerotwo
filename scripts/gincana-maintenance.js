import {verifyPublicationAssets} from '../src/modules/gincana/publicationAssetsBackup.js';
import {recoverFiveReset} from '../src/modules/gincana/gincanaFiveReset.js';
import {operationalLog} from '../src/services/logger.js';
import {verifyArchiveFiles} from '../src/modules/gincana/recognitionFiles.js';
import {verifyEvidenceFiles} from '../src/modules/gincana/evidenceBackup.js';
import fs from'node:fs';import path from'node:path';import{dataDirectory,atomicWriteJson}from'../src/services/jsonStore.js';import{acquireInstanceLock}from'../src/modules/gincana/instanceLock.js';import{migrateData,recoverMigration}from'../src/modules/gincana/foundationMigration.js';import{createBackup,verifyBackup,restoreBackup,pruneBackups,recoverRestore}from'../src/modules/gincana/backupService.js';import{verifyData,readData}from'../src/modules/gincana/verifyService.js';
export function maintenance(action,args=process.argv.slice(2)){
 const option=name=>{const i=args.indexOf(name);return i<0?null:args[i+1]},directory=path.resolve(option('--data-dir')||dataDirectory()),apply=args.includes('--apply'),dryRun=!apply;let lease;
 try{
  if(apply){lease=acquireInstanceLock(directory);recoverRestore(directory);recoverFiveReset(directory);recoverMigration(directory);}
  if(action==='verify'){const data=readData(directory),result=verifyData(data);try{verifyEvidenceFiles(directory,data);verifyArchiveFiles(directory,data);verifyPublicationAssets(directory,data);}catch{result.ok=false;result.errors.push('Evidências locais ausentes ou inconsistentes; conferir backup verificado.');}console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;return result;}
  if(action==='migrate'){const result=migrateData(directory,{dryRun});console.log(JSON.stringify(result));return result;}
  if(action==='backup'){if(dryRun){console.log(JSON.stringify({dryRun:true,files:['config.json','gincanas.json']}));return;}const target=createBackup(directory);const removed=args.includes('--prune')?pruneBackups(directory):[];console.log(JSON.stringify({backup:target,removed}));return;}
  if(action==='restore'){const target=option('--backup');if(!target)throw Error('Informe --backup CAMINHO. Sem --apply, apenas valida.');const checked=verifyBackup(path.resolve(target)),validation=verifyData(checked.data);if(!validation.ok)throw Error(validation.errors.join('; '));const result=restoreBackup(directory,path.resolve(target),{dryRun});console.log(JSON.stringify(result));return result;}
  if(action==='archive'){
   const gid=option('--guild'),eid=option('--event');if(!/^\d{17,20}$/.test(gid||'')||!/^[\w-]+$/.test(eid||''))throw Error('Informe --guild ID --event ID.');const data=readData(directory),event=data['gincanas.json'][gid]?.find(e=>e.id===eid);if(!event||!['finished','archived'].includes(event.status))throw Error('Evento precisa estar encerrado.');const validation=verifyData(data);if(!validation.ok)throw Error(validation.errors.join('; '));
   const target=path.join(directory,'gincana-arquivo',gid,eid+'.json');if(apply){if(fs.existsSync(target)&&JSON.stringify(JSON.parse(fs.readFileSync(target,'utf8')))!==JSON.stringify(event))throw Error('Arquivo histórico existe com outro conteúdo; não sobrescrever.');atomicWriteJson(target,event);if(JSON.stringify(JSON.parse(fs.readFileSync(target,'utf8')))!==JSON.stringify(event))throw Error('Verificação da cópia falhou.');}console.log(JSON.stringify({dryRun,target,activeLedgerPreserved:true}));return;
  }throw Error('Ação de manutenção desconhecida.');
 }catch(error){operationalLog('error','gincana.maintenance.refused',{error});console.error('Manutenção recusada. Confira integridade, schemas suportados, caminhos, permissões e lock; nenhum erro bruto será publicado.');process.exitCode=1;}finally{lease?.release();}
}
