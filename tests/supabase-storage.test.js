import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {captureSnapshot,restoreSnapshot,digest,safeAssetPath} from '../src/services/cloud/snapshot.js';
import {createCloudCoordinator} from '../src/services/cloud/coordinator.js';
import {installDiscordPersistenceBarrier,sendPanelView,sendPingResponse,setCloudCoordinator} from '../src/services/cloud/runtime.js';
import ping from '../src/commands/utilitys/ping.js';
import {cloudConfig} from '../src/services/cloud/config.js';
import {persistSnapshot} from '../src/services/cloud/postgresRepository.js';
import {redact} from '../src/services/logger.js';

const root=fs.mkdtempSync(path.join(os.tmpdir(),'zero-supabase-test-'));
after(()=>{assert.equal(path.dirname(fs.realpathSync(root)),fs.realpathSync(os.tmpdir()));assert.ok(path.basename(root).startsWith('zero-supabase-test-'));fs.rmSync(root,{recursive:true});});
const fresh=()=>fs.mkdtempSync(path.join(root,'cache-'));
const gid='599007864153178185';
const write=(dir,value)=>fs.writeFileSync(path.join(dir,'config.json'),JSON.stringify({[gid]:value}));
function fakeRepository(){const blobs=new Map(),commits=[];return {blobs,commits,upload:async f=>blobs.set(f.sha256,Buffer.from(f.bytes)),commit:async(s,v)=>{commits.push(s);return v+1;},close:async()=>{}};}

test('Supabase: banco vazio restaura cache separado sem importar dados antigos',async()=>{
 const old=fresh(),cache=fresh();write(old,{enabled:true});await restoreSnapshot(cache,{documents:[],files:[]},()=>assert.fail('não deve baixar'));
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(cache,'config.json'))),{});assert.equal(JSON.parse(fs.readFileSync(path.join(old,'config.json')))[gid].enabled,true);
});
test('Supabase: restaura arquivos privados e rejeita adulteração e caminhos externos',async()=>{
 const bytes=Buffer.from('private file'),file={path:`evidence/${gid}/event/file.bin`,sha256:digest(bytes),size:bytes.length},cache=fresh();
 await restoreSnapshot(cache,{documents:[{store:'config.json',key:gid,value:{enabled:true}}],files:[file]},async()=>bytes);
 assert.equal(fs.readFileSync(path.join(cache,file.path),'utf8'),'private file');
 for(const p of ['../secret','evidence/../../secret','evidence/C:/secret','evidence/a\\b','/evidence/a'])assert.throws(()=>safeAssetPath(p));
 await assert.rejects(restoreSnapshot(fresh(),{documents:[],files:[file]},async()=>Buffer.from('bad')),/integridade/);
});
test('Supabase: grava arquivo antes do estado e espera alterações durante o envio',async()=>{
 const dir=fresh(),repository=fakeRepository(),initial=captureSnapshot(dir),order=[];let release,entered;
 const gate=new Promise(r=>release=r),ready=new Promise(r=>entered=r);repository.upload=async f=>{order.push('upload');entered();await gate;repository.blobs.set(f.sha256,f.bytes);};
 const commit=repository.commit;repository.commit=async(s,v)=>{order.push('commit');return commit(s,v);};
 const coordinator=createCloudCoordinator({directory:dir,repository,initialSnapshot:initial,revision:0});
 fs.mkdirSync(path.join(dir,'evidence'));fs.writeFileSync(path.join(dir,'evidence','file.bin'),'bytes');write(dir,{value:1});
 const flush=coordinator.flush();await ready;assert.equal(repository.commits.length,0);write(dir,{value:2});release();await flush;
 assert.equal(order[0],'upload');assert.equal(repository.commits.at(-1).documents[0].value.value,2);const count=repository.commits.length;await coordinator.flush();assert.equal(repository.commits.length,count);
});
test('Supabase: falha de gravação bloqueia efeitos Discord; ACK continua imediato',async()=>{
 const dir=fresh(),repository=fakeRepository(),coordinator=createCloudCoordinator({directory:dir,repository,initialSnapshot:captureSnapshot(dir),revision:0});let sends=0;
 class REST{async request(){sends++;return 'ok';}}
 setCloudCoordinator(coordinator);const undo=installDiscordPersistenceBarrier(REST);
 try{write(dir,{value:1});repository.commit=async()=>{throw Error('database down');};const rest=new REST();await assert.rejects(rest.request({method:'POST',fullRoute:'/channels/1/messages',body:{content:'ok'}}),/interrompida/);
  await assert.rejects(sendPingResponse(()=>rest.request({method:'POST',fullRoute:'/channels/1/messages'})),/interrompida/);assert.equal(sends,0);
  assert.equal(await rest.request({method:'POST',fullRoute:'/interactions/id/token/callback',body:{type:5}}),'ok');assert.equal(sends,1);assert.throws(()=>coordinator.assertHealthy());
 }finally{undo();setCloudCoordinator(null);}
});
test('Supabase: ping envia e edita enquanto outra publicação aguarda a gravação', {timeout: 2000}, async () => {
 const pendingWrite = Promise.withResolvers();
 const sends = [];
 class REST {
  async request({method, body}) { sends.push([method, body]); }
 }
 setCloudCoordinator({flush: () => pendingWrite.promise, assertHealthy() {}});
 const undo = installDiscordPersistenceBarrier(REST);
 const rest = new REST();
 const fullRoute = '/channels/1/messages';
 const publication = rest.request({method: 'POST', fullRoute, body: {content: 'Gincana'}});
 try {
  await ping.execute({
   client: {ws: {ping: 870}}, author: {username: 'test'}, createdTimestamp: 10,
   async reply(body) {
    await rest.request({method: 'POST', fullRoute, body});
    return {createdTimestamp: 1158, edit: body => rest.request({method: 'PATCH', fullRoute: fullRoute + '/2', body})};
   },
  });
  assert.deepEqual(sends.map(([method]) => method), ['POST', 'PATCH']);
  assert.match(JSON.stringify(sends[1][1]), /1148 ms/);
  await sendPanelView(()=>rest.request({method:'PATCH',fullRoute:'/webhooks/1/test/messages/@original',body:{content:'ranking'}}));
  assert.equal(sends[2][1].content,'ranking');
  pendingWrite.resolve();
  await publication;
  assert.equal(sends[3][1].content, 'Gincana');
 } finally {
  pendingWrite.resolve();
  undo();
  setCloudCoordinator(null);
 }
});
test('Supabase: falha de upload não confirma referência inexistente no banco',async()=>{
 const dir=fresh(),repository=fakeRepository(),coordinator=createCloudCoordinator({directory:dir,repository,initialSnapshot:captureSnapshot(dir),revision:0});fs.mkdirSync(path.join(dir,'private-responses'));fs.writeFileSync(path.join(dir,'private-responses','key.bin'),'key');write(dir,{secretRef:true});repository.upload=async()=>{throw Error('storage down');};await assert.rejects(coordinator.flush());assert.equal(repository.commits.length,0);
});
test('Supabase: configura TLS verificado e rejeita pooler de transação e chave pública',()=>{
 const env={DATABASE_URL:'postgresql://zero_two_bot:example@db.example.supabase.co:5432/postgres?sslmode=no-verify',SUPABASE_URL:'https://example.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test'};
 const c=cloudConfig(env);assert.equal(c.database.ssl.rejectUnauthorized,true);assert.ok(!c.database.connectionString.includes('sslmode'));
 assert.throws(()=>cloudConfig({...env,DATABASE_URL:env.DATABASE_URL.replace(':5432',':6543')}),/Session/);assert.throws(()=>cloudConfig({...env,SUPABASE_SECRET_KEY:'sb_publishable_test'}),/publishable/);
 assert.ok(!redact('postgresql://user:password@host/db sb_secret_sensitive').includes('password'));assert.ok(!redact('sb_secret_sensitive').includes('sensitive'));
});
test('Supabase SQL: schema idempotente, isolamento, CAS, rollback e acesso restrito',async()=>{
 const db=new PGlite();try{
  const sql=fs.readFileSync(new URL('../supabase/schema.sql',import.meta.url),'utf8');await db.exec(sql);await db.exec(sql);await db.exec('create role anon; set role zero_two_bot');
  await db.query("insert into zero_two.instances(instance) values('zero-two'),('other')");
  const snapshot={documents:[{store:'config.json',key:gid,value:{enabled:true}},{store:'gincanas.json',key:gid,value:[{points:10,outbox:[{key:'same-operation'}]}]}],files:[]};
  const query=(text,values)=>db.query(text,values).then(r=>({...r,rowCount:r.affectedRows??r.rows.length}));
  assert.equal(await persistSnapshot(query,'zero-two',snapshot,0),1);
  await assert.rejects(persistSnapshot(query,'zero-two',snapshot,0),/revisão/);
  await assert.rejects(persistSnapshot(query,'zero-two',{documents:[{store:'config.json',key:'invalid',value:{}}],files:[]},1));
  assert.equal((await db.query("select revision from zero_two.instances where instance='zero-two'")).rows[0].revision,1);
  assert.equal((await db.query("select count(*)::integer as n from zero_two.documents where instance='zero-two'")).rows[0].n,2);
  assert.equal((await db.query("select count(*)::integer as n from zero_two.documents where instance='other'")).rows[0].n,0);
  const file={path:'evidence/test.bin',sha256:digest(Buffer.from('test')),size:4};
  assert.equal(await persistSnapshot(query,'zero-two',{...snapshot,files:[file]},1),2);
  assert.equal(await persistSnapshot(query,'zero-two',snapshot,2),3);
  assert.equal((await db.query("select count(*)::integer as n from zero_two.garbage")).rows[0].n,1);
  assert.equal(await persistSnapshot(query,'zero-two',{...snapshot,files:[file]},3),4);
  assert.equal((await db.query("select count(*)::integer as n from zero_two.garbage")).rows[0].n,0);
  const previous={...snapshot,files:[file]};
  const configOnly={...previous,documents:[{...snapshot.documents[0],value:{enabled:false}},snapshot.documents[1]]};
  const requests=[];
  const traced=(sql,args)=>{requests.push([sql,args]);return query(sql,args);};
  assert.equal(await persistSnapshot(traced,'zero-two',configOnly,4,previous),5);
  const insert=requests.find(([sql])=>sql.startsWith('insert into zero_two.documents'));
  assert.deepEqual(JSON.parse(insert[1][1]),[configOnly.documents[0]]);
  assert.equal(await persistSnapshot(query,'zero-two',{...configOnly,documents:[configOnly.documents[1]]},5,configOnly),6);
  assert.deepEqual((await db.query("select store from zero_two.documents where instance='zero-two'")).rows,[{store:'gincanas.json'}]);
  await db.exec('reset role; set role anon');await assert.rejects(db.query('select * from zero_two.documents'),/permission denied/);
 }finally{await db.close();}
});
