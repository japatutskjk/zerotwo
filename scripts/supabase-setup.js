import fs from 'node:fs';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import {cloudConfig} from '../src/services/cloud/config.js';
import {redact} from '../src/services/logger.js';

let client;
try{
 const ref='lmvjjlotfumqluvwtrol';
 if(process.env.ZERO_TWO_CONFIRM_NEW_PROJECT!==ref||process.env.SUPABASE_URL!==`https://${ref}.supabase.co`)throw Error('Confirme o NOVO projeto lmvjjlotfumqluvwtrol em ZERO_TWO_CONFIRM_NEW_PROJECT e SUPABASE_URL.');
 const admin=process.env.SUPABASE_ADMIN_DATABASE_URL,password=process.env.ZERO_TWO_DB_PASSWORD;
 if(!admin||admin.includes('[YOUR-DATABASE-PASSWORD]')||!password||password.length<24)throw Error('Preencha SUPABASE_ADMIN_DATABASE_URL e uma ZERO_TWO_DB_PASSWORD com pelo menos 24 caracteres no arquivo privado.');
 const parsed=new URL(admin);if(parsed.hostname!==`db.${ref}.supabase.co`&&!decodeURIComponent(parsed.username).endsWith('.'+ref))throw Error('A conexão administrativa não corresponde ao novo projeto.');
 const config=cloudConfig({...process.env,DATABASE_URL:admin});
 client=new pg.Client(config.database);await client.connect();
 const present=await client.query("select to_regclass('zero_two.instances') as found");
 if(present.rows[0].found){const rows=await client.query('select count(*)::integer as count from zero_two.instances');if(rows.rows[0].count)throw Error('Este schema já está em uso. Não alterar a conta do bot por este instalador; use supabase:check.');}
 await client.query(fs.readFileSync(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
 const statement=await client.query("select format('alter role zero_two_bot login password %L', $1::text) as sql",[password]);await client.query(statement.rows[0].sql);
 const api=createClient(config.url,config.secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:bucket,error}=await api.storage.getBucket(config.bucket);
 if(error){if(!['404','400'].includes(String(error.statusCode)))throw Error('Não foi possível conferir o bucket. Verifique a secret key.');const created=await api.storage.createBucket(config.bucket,{public:false});if(created.error)throw Error('Não foi possível criar o bucket privado.');}
 else if(bucket.public)throw Error('Bucket existente é público. Não será usado pelo bot.');
 console.log('Schema e bucket privado preparados no projeto lmvjjlotfumqluvwtrol. Configure DATABASE_URL com o usuário zero_two_bot e a senha ZERO_TWO_DB_PASSWORD; depois execute npm run supabase:check.');
}catch(error){console.error(redact(error.message));process.exitCode=1;}finally{await client?.end().catch(()=>{});}
