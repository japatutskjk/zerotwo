import { userError } from '../../services/chatPrompt.js';
export function validateMissionWindow(opensAt, closesAt) {
  for (const value of [opensAt, closesAt]) {
    if (!value) continue;
    const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
    if (!match) throw userError('Horário inválido. Use o formato de horário do Discord no painel.');
    const [,year,month,day,hour,minute,second,,offsetHour,offsetMinute]=match;
    const days=new Date(Date.UTC(Number(year),Number(month),0)).getUTCDate();
    if(Number(month)<1||Number(month)>12||Number(day)<1||Number(day)>days||Number(hour)>23||Number(minute)>59||Number(second||0)>59||Number(offsetHour||0)>23||Number(offsetMinute||0)>59||!Number.isFinite(Date.parse(value)))throw userError('A data ou o horário informado não existe.');
  }
  if(opensAt&&closesAt&&Date.parse(closesAt)<=Date.parse(opensAt))throw userError('Fechamento precisa ser posterior à abertura.');
}
