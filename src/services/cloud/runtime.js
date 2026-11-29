let coordinator=null;
export function setCloudCoordinator(value){coordinator=value;}
export function assertStorageHealthy(){if(process.env.ZERO_TWO_STORAGE==='supabase'&&!coordinator)throw Error('Inicie o modo Supabase com npm start (bootstrap obrigatório).');coordinator?.assertHealthy();}
export const flushStorage=async()=>coordinator?.flush();
export const closeStorage=async()=>coordinator?.close();
export function installDiscordPersistenceBarrier(REST){
 const original=REST.prototype.request;
 REST.prototype.request=async function(options){
  // Acknowledgements and modal presentation do not change competition state.
  const acknowledgement=String(options.fullRoute||'').startsWith('/interactions/')&&[5,6,9].includes(options.body?.type);
  if(!acknowledgement&&String(options.method).toUpperCase()!=='GET')await flushStorage();
  return original.call(this,options);
 };
 return()=>{REST.prototype.request=original;};
}
