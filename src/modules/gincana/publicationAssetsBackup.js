import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {validPublicationMedia,mediaFile} from './publicationMedia.js';
import {responseKeyPath,validPrivateResponse} from './privateResponseVault.js';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function publicationAssets(data){
 const result=new Map(),add=ref=>{const prior=result.get(ref.path);if(prior&&(prior.sha256!==ref.sha256||prior.size!==ref.size))throw Error('Referências de mídia/chave conflitantes.');result.set(ref.path,ref);};
 for(const [guildId,events]of Object.entries(data['gincanas.json']||{}))for(const e of events){
  for(const ref of [...(e.announcements||[]).map(a=>a.mediaRef),...(e.missions||[]).map(m=>m.publicationMedia),...(e.scheduledJobs||[]).map(j=>j.payload?.mediaRef)].filter(Boolean)){if(!validPublicationMedia(ref,guildId,e.id))throw Error('Mídia fora da gincana ou inválida.');add({path:ref.path,size:ref.size,sha256:ref.sha256});}
  for(const receipt of e.gameReceipts||[]){if(!validPrivateResponse(receipt.sealed))throw Error('Recibo privado inválido.');add({path:`private-responses/${guildId}/${e.id}/key.bin`,size:32,sha256:receipt.sealed.keyHash});}
 }return [...result.values()];
}
function scoped(directory,relative){if(relative.startsWith('publication-media/'))return mediaFile(directory,relative);const match=/^private-responses\/(\d{17,20})\/([\w-]{1,80})\/key\.bin$/.exec(relative);if(!match)throw Error('Caminho de arquivo privado inválido.');return responseKeyPath(directory,match[1],match[2]).file;}
export function verifyPublicationAssets(directory,data){const refs=publicationAssets(data);for(const ref of refs){const bytes=fs.readFileSync(scoped(directory,ref.path));if(bytes.length!==ref.size||sha(bytes)!==ref.sha256)throw Error('Imagem ou chave de resposta ausente/inconsistente.');}return refs;}
export function copyPublicationAssets(source,target,data){const refs=verifyPublicationAssets(source,data);for(const ref of refs){const destination=scoped(target,ref.path),bytes=fs.readFileSync(scoped(source,ref.path));fs.mkdirSync(path.dirname(destination),{recursive:true});if(fs.existsSync(destination)){const prior=fs.readFileSync(destination);if(prior.length!==ref.size||sha(prior)!==ref.sha256)throw Error('Arquivo existente diverge; não sobrescrever mídia/chave.');}else{const fd=fs.openSync(destination,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}}return refs;}
