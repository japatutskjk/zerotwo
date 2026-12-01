import {MessageFlags} from 'discord.js';
import {sendPanelView} from './cloud/runtime.js';

const queries=new Set(['','painel','equipes','meus pontos','minha equipe','estatisticas','historico','hall','conquistas','diagnostico','evento listar','missao listar','ranking','ranking membros','ranking equipes']);
export function isDataQuery({name,args}){
 const query=args.join(' ').toLowerCase();
 return name==='gincana'&&(queries.has(query)||query.startsWith('ranking equipe '));
}

function override(target,methods){
 return new Proxy(target,{get(object,key){
  if(Object.hasOwn(methods,key))return methods[key];
  const value=Reflect.get(object,key,object);
  return typeof value==='function'?value.bind(object):value;
 }});
}

export async function withQueryFeedback(message,execute){
 // Begin the request before dispatch. Data reads can run while Discord accepts the notice.
 const notice=sendPanelView(()=>message.channel.send({
  content:'🔎 **Buscando informações.** Por favor, aguarde um momento.',
  allowedMentions:{parse:[]},
 })).catch(()=>null);
 let consumed=false;
 async function deliver(payload,fallback){
  if(consumed)return fallback(payload);
  consumed=true;
  const sent=await notice;
  if(!sent?.edit)return fallback(payload);
  const body=typeof payload==='string'?{content:payload}:payload;
  const edit=(Number(body.flags)&MessageFlags.IsComponentsV2)?{...body,content:null}:body;
  try{return await sendPanelView(()=>sent.edit(edit));}catch(error){
   if(error.code===10008)return fallback(payload);
   await sent.delete?.().catch(()=>{});
   throw error;
  }
 }
 const channel=override(message.channel,{send:payload=>deliver(payload,value=>message.channel.send(value))});
 const source=override(message,{channel,reply:payload=>deliver(payload,value=>message.reply(value))});
 try{return await execute(source);}
 finally{
  if(!consumed){const sent=await notice;await sent?.delete?.().catch(()=>{});}
 }
}
