import {createHash} from 'node:crypto';
import {controlEmoji,controlLabel} from './emojis.js';
import {userError} from './chatPrompt.js';

const menus=new Map(),lifetimes=new Map();
export function registerPanelLifetime(id,expires){lifetimes.set(id,expires);}
export function forgetPanelLifetime(id){lifetimes.delete(id);}
const priority=b=>b.custom_id?.startsWith('setup:')&&['review','validate','channels','teams','policies','admins'].includes(b.custom_id.split(':')[2])?-2:b.custom_id?.startsWith('pv0:')?-1:['save','confirm','cancel','cancelconfirm','home','gincana','refresh','catalogo'].includes(b.custom_id?.split(':')[2])?0:[1,3].includes(b.style)?1:2;
const describe=label=>`Abrir ${controlLabel(label).toLocaleLowerCase('pt-BR')} e seguir as orientações.`.slice(0,100);
export function organizePanel(raw){
 const walk=n=>{if(n.type===3)for(const o of n.options||[]){o.description ||= describe(o.label);o.emoji ||= controlEmoji(o.label);}for(const c of n.components||[])walk(c);};walk(raw);
 if(raw.type!==17)return raw;
 const buttons=raw.components.filter(n=>n.type===1).flatMap(n=>n.components.filter(c=>c.type===2));
 if(buttons.length<=5)return compactSections(raw);
 const links=buttons.filter(b=>b.style>=5);if(links.length>5)throw Error('Um container não pode ter mais de cinco links.');
 const chosen=new Set([...links,...buttons.filter(b=>b.style<5).sort((a,b)=>priority(a)-priority(b)).slice(0,5-links.length)]);
 const overflow=buttons.filter(b=>!chosen.has(b));
 raw.components=raw.components.map(n=>n.type===1?{...n,components:n.components.filter(c=>c.type!==2||chosen.has(c))}:n).filter(n=>n.type!==1||n.components.length);
 for(let offset=0;offset<overflow.length;offset+=25){
  const group=overflow.slice(offset,offset+25),id='ux1:'+createHash('sha256').update(JSON.stringify(group)).digest('hex').slice(0,24);
  const choices=new Map(group.map(b=>[b.custom_id,{disabled:!!b.disabled}]));const expires=Math.max(...group.map(b=>lifetimes.get(b.custom_id?.split(':')[1])||Date.now()+600000));menus.set(id,{choices,expires});
  const menu={type:1,components:[{type:3,custom_id:id,placeholder:offset?'Mais ações disponíveis':'Outras ações deste painel',min_values:1,max_values:1,disabled:group.every(b=>b.disabled),options:group.map(b=>({label:controlLabel(b.label),value:b.custom_id,emoji:b.emoji||controlEmoji(b.label),description:b.disabled?'Indisponível no estado atual. Atualize o painel após configurar.':b.style===4?'Requer atenção: revise a confirmação antes de aplicar.':b.custom_id.split(':')[2]==='memory'?'Escolher esta carta do seu tabuleiro privado.':describe(b.label)}))}]};
  const footer=raw.components.findIndex(n=>n.type===10&&n.content?.includes('Comando executado por:'));raw.components.splice(footer<0?raw.components.length:footer,0,menu);
 }
 for(const [id,m] of menus)if(m.expires<Date.now())menus.delete(id);
 return compactSections(raw);
}
function compactSections(raw){while(raw.components.filter(n=>n.type===10||n.type===9).length>6){const index=raw.components.findIndex((n,i)=>n.type===10&&raw.components[i+1]?.type===10&&n.content.length+raw.components[i+1].content.length+2<=4000);if(index<0)break;raw.components[index].content+='\n\n'+raw.components[index+1].content;raw.components.splice(index+1,1);}return raw;}
export function resolvePanelInteraction(i){
 if(!i.customId?.startsWith('ux1:'))return i;
 const menu=menus.get(i.customId),value=i.values?.[0];
 const scan=n=>{n=n.toJSON?.()||n;return n.custom_id===i.customId?n:(n.components||[]).map(scan).find(Boolean);};
 const component=(i.message?.components||[]).map(scan).find(Boolean);
 if(!menu||menu.expires<Date.now()||i.values?.length!==1||!component?.options?.some(o=>o.value===value)||!menu.choices.has(value))throw userError('Este menu expirou ou não pertence ao painel. Reabra pelo comando.');
 if(menu.choices.get(value).disabled)throw userError('Esta opção está indisponível no estado atual. Atualize o painel e confira os requisitos.');
 return new Proxy(i,{get(target,key){if(key==='customId')return value;if(key==='values')return [];if(key==='isButton')return ()=>true;if(key==='isStringSelectMenu')return ()=>false;const v=Reflect.get(target,key,target);return typeof v==='function'?v.bind(target):v;}});
}
