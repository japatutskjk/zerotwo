import {createHmac} from 'node:crypto';
export const subjectHash=(e,id)=>e.recognition?.privacySalt?createHmac('sha256',e.recognition.privacySalt).update(String(id)).digest('hex'):null;
export function privacyAlias(e,id){const hash=subjectHash(e,id);return hash?e.recognition.privacyMasks.find(m=>m.subjectHash===hash)?.alias||null:null;}
export const publicUserLabel=(e,id,admin=false)=>id?(admin?`<@${id}>`:privacyAlias(e,id)||`<@${id}>`):'Não registrado';
export function privacyPolicy(value={}){
 if(!Number.isInteger(value.exportRetentionDays)||value.exportRetentionDays<1||value.exportRetentionDays>30||!Number.isInteger(value.archiveAfterDays)||value.archiveAfterDays<30||value.archiveAfterDays>3650||typeof value.monitorReplays!=='boolean'||(value.hallChannelId!=null&&!/^\d{17,20}$/.test(value.hallChannelId)))throw Error('Política: exportações 1–30 dias, arquivo 30–3650 dias, monitor booleano e canal válido.');return value;
}
