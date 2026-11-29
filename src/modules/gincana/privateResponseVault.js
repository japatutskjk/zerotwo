import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,createCipheriv,createDecipheriv,createHash} from 'node:crypto';
import {dataDirectory} from '../../services/jsonStore.js';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function responseKeyPath(directory,guildId,eventId){
 if(!/^\d{17,20}$/.test(guildId)||!/^\w[\w-]{0,79}$/.test(eventId))throw Error('Escopo de respostas privadas inválido.');
 const root=path.resolve(directory),relative=`private-responses/${guildId}/${eventId}/key.bin`,file=path.resolve(root,relative);let at=root;
 for(const part of path.relative(root,file).split(path.sep)){at=path.join(at,part);if(fs.existsSync(at)&&fs.lstatSync(at).isSymbolicLink())throw Error('Não seguir symlink de respostas privadas.');}return {file,relative};
}
function key(directory,guildId,eventId,{create=false}={}){
 const target=responseKeyPath(directory,guildId,eventId);
 if(!fs.existsSync(target.file)&&create){fs.mkdirSync(path.dirname(target.file),{recursive:true});try{const fd=fs.openSync(target.file,'wx',0o600);try{fs.writeFileSync(fd,randomBytes(32));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}catch(error){if(error.code!=='EEXIST')throw error;}}
 const bytes=fs.readFileSync(target.file);if(bytes.length!==32)throw Error('Chave de respostas privadas inválida.');return bytes;
}
export function sealPrivateResponse(guildId,eventId,value,{directory=dataDirectory()}={}){
 const secret=key(directory,guildId,eventId,{create:true}),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret,iv);cipher.setAAD(Buffer.from(`${guildId}:${eventId}`));
 const bytes=Buffer.concat([cipher.update(String(value),'utf8'),cipher.final()]);return {version:1,keyHash:sha(secret),iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),data:bytes.toString('base64')};
}
export function validPrivateResponse(box){return box?.version===1&&/^[a-f0-9]{64}$/.test(box.keyHash)&&/^[a-f0-9]{24}$/.test(box.iv)&&/^[a-f0-9]{32}$/.test(box.tag)&&typeof box.data==='string'&&box.data.length<=4096&&/^[A-Za-z0-9+/]*={0,2}$/.test(box.data);}
export function openPrivateResponse(guildId,eventId,box,{directory=dataDirectory()}={}){
 if(!validPrivateResponse(box))throw Error('Resposta privada cifrada inválida.');const secret=key(directory,guildId,eventId);if(sha(secret)!==box.keyHash)throw Error('A chave não corresponde à resposta privada.');
 const decipher=createDecipheriv('aes-256-gcm',secret,Buffer.from(box.iv,'hex'));decipher.setAAD(Buffer.from(`${guildId}:${eventId}`));decipher.setAuthTag(Buffer.from(box.tag,'hex'));return Buffer.concat([decipher.update(Buffer.from(box.data,'base64')),decipher.final()]).toString('utf8');
}
