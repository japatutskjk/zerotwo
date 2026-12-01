import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';

const destination=new URL('../assets/weddings/',import.meta.url);
await mkdir(destination,{recursive:true});
const assets=[
 ['cmVNQrF2IscAAAAC/zero-two-hiro.gif','4423b83eb47523d0a88544f87a2f14104c3876b75256c8e926fc0bef1e74a337'],
 ['TeA5u_JwY7oAAAAC/kiss-darling-in-the-franxx.gif','96ea768876aee6880e7c76fe1d768cf0700659049aab28676d2c33d91106863d'],
 ['x126YTmuEGUAAAAC/anime-darling-in-the-franxx.gif','1d932607a83745825de5b2c2eacd05c0ac14a8100b317647b208ce53329a0995'],
 ['gKVTbkXjawUAAAAC/darling-in-the-franxx-zero-two.gif','9fe19d68b49d7b9622f1abba5b198ae26da6cae8c9f12daf1a7f89dab4b4fda7'],
];
await Promise.all(assets.map(async ([resource,digest])=>{
 const response=await fetch('https://media1.tenor.com/m/'+resource,{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Falha ao obter '+resource);
 const bytes=Buffer.from(await response.arrayBuffer());
 if(createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('GIF inesperado: '+resource);
 await writeFile(new URL(resource.split('/')[1],destination),bytes);
}));
