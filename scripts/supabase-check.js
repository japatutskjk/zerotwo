import {cloudConfig} from '../src/services/cloud/config.js';
import {connectRepository} from '../src/services/cloud/postgresRepository.js';
import {redact} from '../src/services/logger.js';
let repository;
try{
 const config=cloudConfig();
 if(config.url!=='https://lmvjjlotfumqluvwtrol.supabase.co')throw Error('Esta preparação está vinculada ao NOVO projeto lmvjjlotfumqluvwtrol.');
 repository=await connectRepository(config);await repository.ping();const data=await repository.load();await repository.check();
 console.log(`Conexão, usuário restrito, transação, exclusividade e bucket privado verificados. Registros: ${data.documents.length}; arquivos: ${data.files.length}. Nenhuma configuração local foi importada.`);
}catch(error){console.error(redact(error.message));process.exitCode=1;}finally{await repository?.close().catch(()=>{});}
