import {askInChat,userError} from '../../services/chatPrompt.js';
import {getEvent} from '../../services/gincanaService.js';
import {savePublicationMedia,imageFromChat,publicationUploadLimit} from './publicationMedia.js';

export async function collectPublicationMedia(i,s,{authorize,apply,render,fetcher}={}){
 const eventId=s.eventId,missionId=s.missionId;
 return askInChat(i,'Envie a imagem como **anexo** ou envie o **link direto** no chat. PNG, JPG/JPEG, GIF e WebP são aceitos até o limite de upload deste canal.',async(_input,message)=>{
  if(s.expires<Date.now()||getEvent(i.guildId)?.id!==eventId||s.missionId!==missionId)throw userError('O painel ou a gincana mudou. Abra novamente antes de enviar a imagem.');
  await authorize();const ref=await savePublicationMedia(imageFromChat(message),{guildId:i.guildId,eventId,limit:publicationUploadLimit(i),...(fetcher?{fetcher}:{})});
  if(s.expires<Date.now()||getEvent(i.guildId)?.id!==eventId||s.missionId!==missionId)throw userError('O contexto mudou durante o upload. A imagem não foi publicada.');
  const ctx=await authorize();await apply(ref,ctx);const body=render();if(s.render)await s.render(body);else if(s.message?.edit)await s.message.edit(body);
  return 'Imagem adicionada à prévia. Revise e confirme a publicação no painel.';
 });
}
