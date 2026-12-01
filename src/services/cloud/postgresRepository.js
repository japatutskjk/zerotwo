import pg from 'pg';
import {randomBytes} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {digest} from './snapshot.js';

export async function connectRepository(config,{onFailure=()=>{}}={}){
 const client=new pg.Client(config.database);
 let broken=null,closed=false;
 client.on('error',error=>{broken=error;onFailure(error);});
 client.on('end',()=>{if(!closed){broken=Error('Sessão PostgreSQL encerrada.');onFailure(broken);}});
 const api=createClient(config.url,config.secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(30000)})}});
 const query=async(text,values)=>{if(broken)throw Error('Conexão exclusiva com o banco foi perdida.');return client.query(text,values);};
 try{
  await client.connect();
  const role=await query('select current_user as name');
  if(role.rows[0].name!=='zero_two_bot')throw Error('Use o usuário restrito zero_two_bot na DATABASE_URL do bot.');
  const lock=await query("select pg_try_advisory_lock(hashtextextended($1,0)) as locked",['zero-two:'+config.instance]);
  if(!lock.rows[0].locked)throw Error('Outra instância do Zero Two já está conectada ao banco.');
  await query('insert into zero_two.instances(instance) values($1) on conflict do nothing',[config.instance]);
  const {data:bucket,error}=await api.storage.getBucket(config.bucket);if(error)throw Error('Bucket privado não encontrado. Execute supabase:setup no novo projeto.');if(bucket.public)throw Error('O bucket do bot precisa ser privado.');
 }catch(error){closed=true;await client.end().catch(()=>{});throw error;}
 const objectKey=hash=>`${config.instance}/${hash}`;
 return {
  async load(){
   const [state,docs,files]=await Promise.all([query('select revision from zero_two.instances where instance=$1',[config.instance]),query('select store,guild_id as key,value from zero_two.documents where instance=$1 order by store,guild_id',[config.instance]),query('select path,sha256,size from zero_two.files where instance=$1 order by path',[config.instance])]);
   return {revision:Number(state.rows[0].revision),documents:docs.rows.map(row => row.store === 'gincanas.json' && typeof row.value === 'string' ? {...row, value:JSON.parse(row.value)} : row),files:files.rows.map(f=>({...f,size:Number(f.size)}))};
  },
  async download(file){const {data,error}=await api.storage.from(config.bucket).download(objectKey(file.sha256));if(error)throw Error('Não foi possível recuperar um arquivo privado do Supabase.');return Buffer.from(await data.arrayBuffer());},
  async upload(file){const {error}=await api.storage.from(config.bucket).upload(objectKey(file.sha256),file.bytes,{contentType:'application/octet-stream',upsert:false});
   if(error){if(!['409','400'].includes(String(error.statusCode)))throw Error('Falha ao salvar arquivo privado no Supabase.');const bytes=await this.download(file);if(digest(bytes)!==file.sha256)throw Error('Arquivo existente diverge do hash esperado.');}
  },
  async commit(snapshot,expected,previous){return persistSnapshot(query,config.instance,snapshot,expected,previous);},
  async ping(){await query('select 1');},
  async cleanup(){
   const old=await query('select sha256 from zero_two.garbage where instance=$1 limit 100',[config.instance]);if(!old.rows.length)return;
   const hashes=old.rows.map(r=>r.sha256),{error}=await api.storage.from(config.bucket).remove(hashes.map(objectKey));if(error)throw Error('Limpeza de objetos antigos pendente.');
   await query('delete from zero_two.garbage where instance=$1 and sha256=any($2::text[])',[config.instance,hashes]);
  },
  async check(){
   await query('begin');try{
    await query('update zero_two.instances set updated_at=now() where instance=$1',[config.instance]);
    await query("insert into zero_two.documents(instance,store,guild_id,value) values($1,'config.json','999999999999999999','{}') on conflict do nothing",[config.instance]);
   }finally{await query('rollback');}
   const bytes=randomBytes(32),file={bytes,sha256:digest(bytes)};
   try{await this.upload(file);if(digest(await this.download(file))!==file.sha256)throw Error('Falha na leitura de teste do Storage.');}
   finally{const {error}=await api.storage.from(config.bucket).remove([objectKey(file.sha256)]);if(error)throw Error('Falha ao remover arquivo temporário da verificação.');}
  },
  async close(){if(!closed){closed=true;await client.end();}},
 };
}

export async function persistSnapshot(query,instance,snapshot,expected,previous){
   await query('begin');
   try{
    const state=await query('update zero_two.instances set revision=revision+1,updated_at=now() where instance=$1 and revision=$2 returning revision',[instance,expected]);
    if(!state.rowCount)throw Error('A revisão do banco mudou fora desta instância.');
    // One transaction includes configuration, competition, ledger, outbox and
    // the private file manifest. Rows are isolated by instance and guild.
    let changed=snapshot.documents;
    if(previous){
     const key=row=>row.store+'/'+row.key;
     const prior=new Map(previous.documents.map(row=>[key(row),row]));
     changed=snapshot.documents.filter(row=>{
      const old=prior.get(key(row));
      prior.delete(key(row));
      return !old || (old!==row && JSON.stringify(old.value)!==JSON.stringify(row.value));
     });
     if(prior.size)await query(`delete from zero_two.documents d using
      jsonb_to_recordset($2::jsonb) as r(store text,key text)
      where d.instance=$1 and d.store=r.store and d.guild_id=r.key`,
      [instance,JSON.stringify([...prior.values()].map(({store,key})=>({store,key})))]);
    }else await query('delete from zero_two.documents where instance=$1',[instance]);
    if(changed.length)await query(`insert into zero_two.documents(instance,store,guild_id,value)
      select $1,r.store,r.key,r.value from jsonb_to_recordset($2::jsonb) as r(store text,key text,value jsonb)
      on conflict(instance,store,guild_id) do update set value=excluded.value`,
      [instance,JSON.stringify(changed.map(row=>row.store==='gincanas.json'?{...row,value:JSON.stringify(row.value)}:row))]);
    await query(`insert into zero_two.garbage(instance,sha256)
      select distinct instance,sha256 from zero_two.files where instance=$1
      and sha256 not in (select r.sha256 from jsonb_to_recordset($2::jsonb) as r(sha256 text))
      on conflict do nothing`,[instance,JSON.stringify(snapshot.files.map(({bytes,...f})=>f))]);
    await query('delete from zero_two.files where instance=$1',[instance]);
    await query(`insert into zero_two.files(instance,path,sha256,size)
      select $1,r.path,r.sha256,r.size from jsonb_to_recordset($2::jsonb) as r(path text,sha256 text,size bigint)`,[instance,JSON.stringify(snapshot.files.map(({bytes,...f})=>f))]);
    await query('delete from zero_two.garbage g using zero_two.files f where g.instance=$1 and f.instance=g.instance and f.sha256=g.sha256',[instance]);
    await query('commit');return Number(state.rows[0].revision);
   }catch(error){await query('rollback').catch(()=>{});throw error;}
}
