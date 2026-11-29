export function cloudConfig(env=process.env){
 const instance=env.ZERO_TWO_INSTANCE||'zero-two',bucket=env.SUPABASE_STORAGE_BUCKET||'zero-two-private';
 if(!/^[a-z0-9_-]{1,40}$/.test(instance)||!/^[a-z0-9-]{1,63}$/.test(bucket))throw Error('Nome da instância ou bucket inválido.');
 let database,url;try{database=new URL(env.DATABASE_URL);url=new URL(env.SUPABASE_URL);}catch{throw Error('Configure DATABASE_URL e SUPABASE_URL nas variáveis privadas.');}
 if(!['postgres:','postgresql:'].includes(database.protocol)||database.port==='6543')throw Error('Use conexão direta ou Session Pooler (porta 5432), não Transaction Pooler.');
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/')throw Error('SUPABASE_URL deve ser a URL HTTPS raiz do novo projeto.');
 const secret=env.SUPABASE_SECRET_KEY;if(!secret||secret.startsWith('sb_publishable_'))throw Error('Configure a secret key do novo projeto; não use publishable/anon.');
 // URL parameters must not override certificate verification in node-postgres.
 for(const name of ['sslmode','sslcert','sslkey','sslrootcert'])database.searchParams.delete(name);
 return {instance,bucket,url:url.origin,secret,database:{connectionString:database.href,ssl:{rejectUnauthorized:true,...(env.SUPABASE_DB_CA_BASE64?{ca:Buffer.from(env.SUPABASE_DB_CA_BASE64,'base64').toString('utf8')}:{})},connectionTimeoutMillis:15000,query_timeout:30000,statement_timeout:25000,application_name:'zero-two'}};
}
