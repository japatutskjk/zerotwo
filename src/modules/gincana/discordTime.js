import {userError} from '../../services/chatPrompt.js';
import {validateMissionWindow} from './dateValidation.js';
const styles=new Set(['t','T','d','D','f','F','s','S','R']);
export function discordTime(value,style='f',fallback='Sem horário definido'){
 const ms=value instanceof Date?value.getTime():typeof value==='number'?value:Date.parse(value);
 if(!Number.isFinite(ms)||ms<0||ms>253402300799000)return fallback;
 return `<t:${Math.floor(ms/1000)}:${styles.has(style)?style:'f'}>`;
}
export function userTime(input,{now=Date.now(),original=null,allowDuration=true}={}){
 const value=String(input??'').trim();if(!value||value==='-')return null;
 if(original&&Number.isFinite(Date.parse(original))&&value===discordTime(original))return new Date(original).toISOString();
 const match=/^<t:(\d{1,12})(?::([tTdDfFsSR]))?>$/.exec(value);
 if(match){const seconds=Number(match[1]);if(seconds<=253402300799)return new Date(seconds*1000).toISOString();}
 // Canonical dates from saved records and previously opened forms remain compatible.
 if(/(?:Z|[+-]\d\d:\d\d)$/.test(value)){validateMissionWindow(value,null);return new Date(value).toISOString();}
 if(allowDuration){const phrase=value.toLocaleLowerCase('pt-BR').replace(/^daqui\s+a\s+/,'');let seconds=0,count=0;const re=/(\d+)\s*(dias?|d|horas?|h|minutos?|min|m|segundos?|seg|s)/g;const rest=phrase.replace(re,(_,n,unit)=>{count++;seconds+=Number(n)*({d:86400,h:3600,m:60,s:1}[unit[0]]);return '';});if(count&&!rest.trim()&&Number.isSafeInteger(seconds)&&seconds>0&&seconds<=31536000&&Number.isFinite(now))return new Date(now+seconds*1000).toISOString();}
 throw userError(allowDuration?'Informe um horário do Discord, como <t:1794855600:F>, ou um intervalo como 30m, 2h ou 1h 30m.':'Informe um horário do Discord, como <t:1794855600:F>.');
}
export function calendarDay(input){
 const value=String(input??'').trim(),pt=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
 const day=pt?`${pt[3]}-${pt[2]}-${pt[1]}`:value;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw userError('Informe uma data válida no formato DD/MM/AAAA.');
 return day;
}
