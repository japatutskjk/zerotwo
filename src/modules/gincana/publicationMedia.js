import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import {randomUUID,createHash} from 'node:crypto';
import {AttachmentBuilder,MediaGalleryBuilder} from 'discord.js';
import {dataDirectory} from '../../services/jsonStore.js';
import {userError} from '../../services/chatPrompt.js';

export const DEFAULT_UPLOAD_LIMIT=20*1024*1024;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function publicationUploadLimit(source){
 const guildLimit=source.guild?.maximumFileSize||({0:20,1:20,2:50,3:100}[source.guild?.premiumTier]||20)*1024*1024;
 const interactionLimit=Number(source.attachmentSizeLimit)||guildLimit;
 return Math.min(guildLimit,interactionLimit);
}
export function publicAddress(address){
 if(isIP(address)===4){const [a,b,c]=address.split('.').map(Number);return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||(b===0&&(c===0||c===2))))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));}
 if(isIP(address)===6){const value=address.toLowerCase();return /^[23]/.test(value)&&!/^2001:(?:db8:|0:|:)/.test(value)&&!value.startsWith('2002:');}return false;
}
export async function resolveImageURL(input,{resolver=lookup}={}){
 let url;try{url=new URL(input);}catch{throw userError('Envie o arquivo ou um link direto de imagem válido.');}
 const hostname=url.hostname.replace(/^\[|\]$/g,'');
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port&&!['80','443'].includes(url.port)||/(?:^|\.)(?:localhost|local|internal|lan|home)$/.test(hostname.toLowerCase()))throw userError('Use um link público de imagem, sem senha ou endereço local.');
 const addresses=isIP(hostname)?[{address:hostname,family:isIP(hostname)}]:await resolver(hostname,{all:true,verbatim:true});
 if(!addresses.length||addresses.some(v=>!publicAddress(v.address)))throw userError('Esse link não aponta para um servidor público de imagens.');
 return {url,address:addresses[0]};
}
async function imageRequest(target,{limit,signal}){
 return new Promise((resolve,reject)=>{
  const request=(target.url.protocol==='https:'?https:http).get(target.url,{signal,headers:{'User-Agent':'ZeroTwo-ImageUpload/1.0',Accept:'image/*'},lookup:(_host,options,done)=>options?.all?done(null,[target.address]):done(null,target.address.address,target.address.family)},async response=>{
   try{
    if([301,302,303,307,308].includes(response.statusCode)){response.resume();return resolve({redirect:response.headers.location});}
    if(response.statusCode<200||response.statusCode>=300){response.resume();throw userError(`Não consegui acessar a imagem (HTTP ${response.statusCode}). Envie o arquivo pelo chat ou use outro link direto.`);}
    if(Number(response.headers['content-length'])>limit){response.destroy();throw userError('A imagem ultrapassa o limite de upload deste canal. Envie um arquivo menor.');}
    const parts=[];let size=0;for await(const part of response){size+=part.length;if(size>limit){response.destroy();throw userError('A imagem ultrapassa o limite de upload deste canal. Envie um arquivo menor.');}parts.push(part);}
    resolve({bytes:Buffer.concat(parts),contentType:response.headers['content-type']||''});
   }catch(error){reject(error);}
  });request.on('error',reject);
 });
}
export async function fetchPublicationImage(url,{limit=DEFAULT_UPLOAD_LIMIT,resolver=lookup,transport=imageRequest}={}){
 const signal=AbortSignal.timeout(15000);
 for(let redirects=0;redirects<=3;redirects++){
  const target=await resolveImageURL(url,{resolver}),response=await transport(target,{limit,signal});
  if(response.redirect){url=new URL(response.redirect,target.url).href;continue;}
  if(!response.bytes||response.bytes.length>limit)throw userError('A imagem ultrapassa o limite de upload deste canal.');return response.bytes;
 }throw userError('O link redireciona muitas vezes. Envie o arquivo no chat ou use o link direto da imagem.');
}
export function imageExtension(bytes){
 if(bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';
 if(bytes.length>=10&&/^GIF8[79]a$/.test(bytes.subarray(0,6).toString('ascii')))return 'gif';
 if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'jpg';
 if(bytes.length>=12&&bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP')return 'webp';
 throw userError('O arquivo não é uma imagem compatível. Envie PNG, JPG/JPEG, GIF ou WebP; páginas de sites e vídeos não são imagens.');
}
export function mediaFile(directory,relative){
 if(typeof relative!=='string'||!/^publication-media\/\d{17,20}\/[\w-]{1,80}\/[a-f0-9-]{36}\.(png|jpg|gif|webp)$/.test(relative))throw Error('Caminho de mídia inválido.');
 const root=path.resolve(directory),file=path.resolve(root,relative);if(!file.startsWith(root+path.sep))throw Error('Mídia fora do diretório.');
 let at=root;for(const part of path.relative(root,file).split(path.sep)){at=path.join(at,part);if(fs.existsSync(at)&&fs.lstatSync(at).isSymbolicLink())throw Error('Não seguir symlink de mídia.');}return file;
}
export function validPublicationMedia(ref,guildId,eventId){return !!ref&&typeof ref.id==='string'&&ref.path===`publication-media/${guildId}/${eventId}/${ref.id}.${ref.ext}`&&['png','jpg','gif','webp'].includes(ref.ext)&&ref.name===`zero-two-${ref.id}.${ref.ext}`&&Number.isSafeInteger(ref.size)&&ref.size>0&&ref.size<=100*1024*1024&&/^[a-f0-9]{64}$/.test(ref.sha256);}
export async function savePublicationMedia(input,{guildId,eventId,limit=DEFAULT_UPLOAD_LIMIT,directory=dataDirectory(),fetcher=fetchPublicationImage}={}){
 if(!/^\d{17,20}$/.test(guildId)||!/^\w[\w-]{0,79}$/.test(eventId))throw userError('Abra uma gincana antes de adicionar uma imagem.');
 if(input.size>limit)throw userError('O arquivo ultrapassa o limite de upload deste canal.');
 const bytes=await fetcher(input.url,{limit});if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>limit)throw userError('Imagem vazia ou acima do limite de upload.');
 const ext=imageExtension(bytes),id=randomUUID(),ref={id,ext,path:`publication-media/${guildId}/${eventId}/${id}.${ext}`,name:`zero-two-${id}.${ext}`,size:bytes.length,sha256:sha(bytes)},file=mediaFile(directory,ref.path);
 fs.mkdirSync(path.dirname(file),{recursive:true});const fd=fs.openSync(file,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}return ref;
}
export function publicationMediaBytes(ref,{guildId,eventId,directory=dataDirectory()}={}){if(!validPublicationMedia(ref,guildId,eventId))throw Error('Referência de mídia inválida.');const bytes=fs.readFileSync(mediaFile(directory,ref.path));if(bytes.length!==ref.size||sha(bytes)!==ref.sha256)throw Error('Imagem salva mudou ou está incompleta.');return bytes;}
export function withPublicationMedia(body,ref,{guildId,eventId}={}){
 if(!ref)return {...body,attachments:[]};
 const bytes=publicationMediaBytes(ref,{guildId,eventId}),file=new AttachmentBuilder(bytes,{name:ref.name});
 return {...body,files:[file],attachments:[]};
}
export function addPublicationGallery(box,ref){if(ref)box.addMediaGalleryComponents(new MediaGalleryBuilder({items:[{media:{url:`attachment://${ref.name}`},description:'Imagem enviada pela organização da gincana'}]}));return box;}
export function imageFromChat(message){
 const attachment=message.attachments?.find?.(v=>v.contentType?.startsWith('image/')||/\.(?:png|jpe?g|gif|webp)(?:\?|$)/i.test(v.name||v.url))||message.attachments?.first?.();
 if(attachment)return {url:attachment.url,size:attachment.size};
 const url=String(message.content||'').match(/https?:\/\/[^\s<>]+/i)?.[0];if(!url)throw userError('Envie uma imagem como anexo ou um link direto de imagem.');return {url:url.replace(/[\])]+$/,'')};
}
