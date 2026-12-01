const keys=new Set(['panel','games','publicCategory','teamCategory','commands','registration','missions','ranking','announcements','hall','audit','errors','feedback']);
const snowflake=id=>/^\d{17,20}$/.test(id||'');
export function validateSetup(value,gid){
 if(value==null)return true;
 if(typeof value!=='object'||Array.isArray(value)||value.schemaVersion!==1||!/^[a-f0-9-]{36}$/.test(value.id||'')||!value.resources||typeof value.resources!=='object'||Array.isArray(value.resources))throw Error('Estado de configuração automática inválido.');
 if(value.publicCategoryId!=null&&!snowflake(value.publicCategoryId))throw Error('Categoria pública do assistente inválida.');
 for(const [key,record]of Object.entries(value.resources)){
  // Older feedback channels were saved before this resource used a phase.
  if(key==='feedback' && record?.created===true && record.phase===undefined && snowflake(record.id) && Object.keys(record).every(k=>['id','created'].includes(k)))continue;
  if(!keys.has(key)||!record||!['pending','creating','ready'].includes(record.phase)||(record.id!=null&&!snowflake(record.id))||(record.phase==='ready'&&!snowflake(record.id)))throw Error('Recurso do assistente inválido.');
  if(record.attemptId!=null&&!/^[a-f0-9-]{36}$/.test(record.attemptId))throw Error('Tentativa de criação inválida.');
  if(record.replacementFrom!=null&&!snowflake(record.replacementFrom))throw Error('Vínculo substituído inválido.');
  if(record.marker!=null&&record.marker!==`kyota-setup:${gid}:${value.id}:${key}${record.attemptId?':'+record.attemptId:''}`)throw Error('Marcador de recurso fora do servidor.');
  if(record.phase==='creating'&&!record.marker)throw Error('Intenção de criação sem marcador.');
 }
 if(value.completedAt!=null&&!Number.isFinite(Date.parse(value.completedAt)))throw Error('Data de conclusão inválida.');
 if(value.validatedBy!=null&&!snowflake(value.validatedBy))throw Error('Responsável pela configuração inválido.');
 return true;
}
