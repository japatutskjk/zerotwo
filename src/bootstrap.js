import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {REST} from 'discord.js';
import {cloudConfig} from './services/cloud/config.js';
import {connectRepository} from './services/cloud/postgresRepository.js';
import {captureSnapshot,restoreSnapshot} from './services/cloud/snapshot.js';
import {createCloudCoordinator} from './services/cloud/coordinator.js';
import {setCloudCoordinator,installDiscordPersistenceBarrier} from './services/cloud/runtime.js';

const mode=process.env.ZERO_TWO_STORAGE||'json';
if(!['json','supabase'].includes(mode))throw Error('ZERO_TWO_STORAGE deve ser json ou supabase.');
if(mode==='supabase'){
 let coordinator,repository;
 const fatal=()=>{console.error('Persistência Supabase indisponível. Bot interrompido; nenhum fallback para dados locais.');setImmediate(()=>process.exit(1));};
 try{
  repository=await connectRepository(cloudConfig(),{onFailure:error=>{if(coordinator)coordinator.fail(error);else fatal();}});
  const snapshot=await repository.load();
  // Never import data/ implicitly. Every cloud boot restores a disposable cache
  // from the explicitly configured NEW project, including an empty database.
  const cache=fs.mkdtempSync(path.join(os.tmpdir(),'zero-two-cloud-'));
  process.env.KYOTA_DATA_DIR=cache;
  await restoreSnapshot(cache,snapshot,record=>repository.download(record));
  coordinator=createCloudCoordinator({directory:cache,repository,revision:snapshot.revision,initialSnapshot:captureSnapshot(cache,{knownBlobs:new Set(snapshot.files.map(f=>f.sha256))}),onFailure:fatal});
  setCloudCoordinator(coordinator);installDiscordPersistenceBarrier(REST);
  const timer=setInterval(()=>void coordinator.flush().catch(()=>{}),2000);timer.unref();
  const heartbeat=setInterval(()=>void repository.ping().catch(error=>coordinator.fail(error)),10000);heartbeat.unref();
  console.log('Supabase conectado: estado e arquivos privados recuperados. Dados locais antigos não foram importados.');
 }catch(error){await repository?.close().catch(()=>{});console.error('Inicialização Supabase recusada: confira as variáveis privadas, schema, usuário e bucket. Execute npm run supabase:check.');process.exit(1);}
}
await import('./index.js');
