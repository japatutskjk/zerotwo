import {captureSnapshot} from './snapshot.js';

// The legacy domain stays synchronous. All Discord effects await this durable
// barrier; changes after capture cause another pass before the effect is sent.
export function createCloudCoordinator({directory,repository,initialSnapshot,revision,onFailure=()=>{}}){
 let last=initialSnapshot,version=revision,inflight=null,failure=null,closed=false;
 const knownBlobs=new Set(initialSnapshot.files.map(f=>f.sha256));
 const documentCache=new Map(),hashCache=new Map(),capture=()=>captureSnapshot(directory,{knownBlobs,hashCache,documentCache});
 const healthy=()=>{if(failure)throw failure;if(closed)throw Error('Persistência encerrada.');};
 const fail=error=>{if(!failure){failure=new Error('Persistência Supabase indisponível. A operação foi interrompida para proteger os dados.',{cause:error});onFailure(failure);}return failure;};
 async function drain(){
  for(;;){healthy();const snapshot=capture();if(snapshot.hash===last.hash)return;
   for(const file of snapshot.files)if(!knownBlobs.has(file.sha256)){await repository.upload(file);knownBlobs.add(file.sha256);}
   version=await repository.commit(snapshot,version,last);last={...snapshot,files:snapshot.files.map(({bytes,...file})=>file)};
   knownBlobs.clear();for(const file of last.files)knownBlobs.add(file.sha256);
   // Obsolete blobs are deleted only after their references leave the committed
   // manifest. Failed cleanup stays in the database for a later attempt.
   try{await repository.cleanup?.();}catch{}
  }
 }
 return {
  assertHealthy:healthy,
  fail,
  async flush(){for(;;){healthy();if(!inflight){inflight=drain().catch(error=>{throw fail(error);});inflight.catch(()=>{});}
   const work=inflight;try{await work;}finally{if(inflight===work)inflight=null;}
   healthy();if(capture().hash===last.hash)return;
  }
  },
  async close(){try{await this.flush();}finally{closed=true;await repository.close();}},
  get revision(){return version;},
 };
}
