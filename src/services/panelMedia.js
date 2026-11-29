import {readGincanaConfig} from './guildConfig.js';
// Mídia pública horizontal. O intervalo de reprodução pertence ao arquivo GIF.
export const DEFAULT_BANNER='https://media1.tenor.com/m/RLz-ZlCBkwEAAAAd/zero-two-winken.gif';
export function mediaURL(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&/^(?:media\d?\.tenor\.com|cdn\.discordapp\.com|media\.discordapp\.net|(?:media\d?|i)\.giphy\.com)$/.test(u.hostname)&&/\.(?:gif|png|webp|jpe?g)$/i.test(u.pathname)?u.href:null;}catch{return null;}}
export const panelMedia=guildId=>({enabled:true,bannerUrl:DEFAULT_BANNER,thumbnail:true,...(guildId?readGincanaConfig(guildId).panelMedia:{})});
export function mediaHeader(box,title,icon){const url=mediaURL(icon);if(url)box.components[0]={type:9,components:[{type:10,content:title}],accessory:{type:11,media:{url},description:'Ícone do servidor'}};return box;}
export const validPanelMedia=m=>!!m&&typeof m.enabled==='boolean'&&typeof m.thumbnail==='boolean'&&!!mediaURL(m.bannerUrl);
export async function validateBanner(url,{fetcher=fetch}={}){
 if(!mediaURL(url))throw Error('Use um link HTTPS direto de GIF/PNG do Tenor, Giphy ou CDN do Discord.');
 const response=await fetcher(url,{redirect:'error',headers:{Range:'bytes=0-31'},signal:AbortSignal.timeout(8000)});
 if(!response.ok||!response.body?.getReader)throw Error('Não foi possível verificar o banner. Confira o link direto e tente salvar novamente.');
 const reader=response.body.getReader(),chunks=[];let length=0;
 try{while(length<32){const {value,done}=await reader.read();if(done)break;chunks.push(Buffer.from(value).subarray(0,32-length));length+=chunks.at(-1).length;}}finally{await reader.cancel();}
 const b=Buffer.concat(chunks);let width,height;
 if(b.length>=10&&/^GIF8[79]a$/.test(b.toString('ascii',0,6))){width=b.readUInt16LE(6);height=b.readUInt16LE(8);}
 else if(b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){width=b.readUInt32BE(16);height=b.readUInt32BE(20);}
 else throw Error('O banner precisa ser um arquivo GIF ou PNG válido.');
 if(width<480||height<100||width/height<1.6)throw Error('Escolha um banner horizontal com pelo menos 480 px de largura e proporção próxima de 16:9.');
 return {width,height};
}
