import {AsyncLocalStorage} from 'node:async_hooks';
import {performance} from 'node:perf_hooks';
import {operationalLog} from '../logger.js';

const panelResponse = new AsyncLocalStorage();
export const sendPanelView = send => panelResponse.run(true,send);
const pingResponse = new AsyncLocalStorage();
const slowRequestMs = 1500;

let coordinator=null;
export function setCloudCoordinator(value){coordinator=value;}
export function assertStorageHealthy(){if(process.env.ZERO_TWO_STORAGE==='supabase'&&!coordinator)throw Error('Inicie o modo Supabase com npm start (bootstrap obrigatório).');coordinator?.assertHealthy();}
export const flushStorage=async()=>coordinator?.flush();
export const closeStorage=async()=>coordinator?.close();
export const sendPingResponse = (send) => pingResponse.run(true, send);

export function installDiscordPersistenceBarrier(REST){
 const original=REST.prototype.request;
 REST.prototype.request=async function(options){
  // Acknowledgements and modal presentation do not change competition state.
  const route = String(options.fullRoute || '');
  const method = String(options.method).toUpperCase();
  const acknowledgement = route.startsWith('/interactions/') && [5, 6, 9].includes(options.body?.type);
  if (acknowledgement || method === 'GET') return original.call(this, options);

  const started = performance.now();
  let restStarted;
  try {
   const isPing = pingResponse.getStore() && ['POST', 'PATCH'].includes(method)
    && /^\/channels\/\d+\/messages(?:\/\d+)?$/.test(route);
   const isPanelView = panelResponse.getStore() && (
    (method==='PATCH' && /^\/webhooks\/\d+\/[^/]+\/messages\/@original$/.test(route)) ||
    (method==='PATCH' && /^\/channels\/\d+\/messages\/\d+$/.test(route)) ||
    (method==='POST' && /^\/channels\/\d+\/messages$/.test(route))
   );
   if (isPing || isPanelView) assertStorageHealthy();
   else await flushStorage();
   restStarted = performance.now();
   return await original.call(this, options);
  } finally {
   const finished = performance.now();
   if (finished - started >= slowRequestMs) {
    operationalLog('warn', 'discord.rest.slow', {timings: {
     persistenceMs: Math.round((restStarted ?? finished) - started),
     discordRestMs: restStarted === undefined ? null : Math.round(finished - restStarted),
    }});
   }
  }
 };
 return()=>{REST.prototype.request=original;};
}
