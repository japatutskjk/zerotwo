import {missionWrite,missionIn,requireMissionStaff} from './missionDomain.js';
import {validPublicationMedia} from './publicationMedia.js';
import {userError} from '../../services/chatPrompt.js';
export function setMissionMedia(gid,eid,id,ref,ctx){requireMissionStaff(ctx);if(ref&&!validPublicationMedia(ref,gid,eid))throw userError('Imagem inválida ou pertencente a outra gincana.');return missionWrite(gid,eid,{...ctx,type:'mission-media'},e=>{const m=missionIn(e,id);if(['closed','cancelled'].includes(m.status))throw userError('Esta missão foi encerrada. A imagem histórica será preservada.');m.publicationMedia=ref||null;});}
