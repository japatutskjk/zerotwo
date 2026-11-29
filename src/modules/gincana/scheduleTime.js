import {userTime} from './discordTime.js';
import {validateMissionWindow} from './dateValidation.js';
import {userError} from '../../services/chatPrompt.js';
export function validTimeZone(zone){try{new Intl.DateTimeFormat('pt-BR',{timeZone:zone}).format();return typeof zone==='string'&&zone.length<80;}catch{return false;}}
export function scheduleInstant(input,zone='America/Sao_Paulo',{now=Date.now()}={}){
 const value=String(input||'').trim();if(!value)return null;if(value.startsWith('<t:')||/^(?:daqui\s+a\s+)?\d+\s*(?:d|h|m|s)/i.test(value))return {utc:userTime(value,{now}),local:null};if(!validTimeZone(zone))throw userError('Fuso IANA inválido.');
 if(/(?:Z|[+-]\d\d:\d\d)$/.test(value)){validateMissionWindow(value,null);return {utc:new Date(value).toISOString(),local:null};}
 const match=/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)$/.exec(value);if(!match)throw userError('Use ISO com fuso ou YYYY-MM-DD HH:mm no fuso do servidor.');
 const wanted=match.slice(1).map(Number),base=Date.UTC(wanted[0],wanted[1]-1,wanted[2],wanted[3],wanted[4]);
 if(new Date(base).toISOString().slice(0,16)!==value.replace(' ','T'))throw userError('Data/hora inexistente.');
 const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),parts=ms=>{const p=Object.fromEntries(formatter.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));return [p.year,p.month,p.day,p.hour,p.minute].map(Number);};
 const offsets=new Set();for(const delta of [-86400000,0,86400000]){const p=parts(base+delta);offsets.add(Date.UTC(p[0],p[1]-1,p[2],p[3],p[4])-(base+delta));}
 const candidates=[...offsets].map(offset=>base-offset).filter(ms=>parts(ms).every((v,i)=>v===wanted[i]));if(candidates.length!==1)throw userError('Horário local ambíguo/inexistente; informe ISO com offset explícito.');return {utc:new Date(candidates[0]).toISOString(),local:value.replace('T',' ')};
}
