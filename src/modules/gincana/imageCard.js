import {createRequire} from 'node:module';
import {Readable} from 'node:stream';
import {resolvePortraits} from './cardPortraits.js';
import { Resvg } from '@resvg/resvg-js';
import { createHash } from 'node:crypto';

const escape = value => String(value ?? '').replace(/[\x00-\x1f]/g, ' ').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[ch]);
const clip = (value, max) => Array.from(String(value ?? '')).length > max ? Array.from(String(value)).slice(0,max-1).join('')+'…' : value;
const require = createRequire(import.meta.url);
const font = {
  loadSystemFonts: false,
  defaultFontFamily: 'DejaVu Sans',
  fontFiles: ['DejaVuSans.ttf', 'DejaVuSans-Bold.ttf'].map(name => require.resolve('dejavu-fonts-ttf/ttf/'+name)),
};
const cache = new Map();
export function makeCard({kind,title,subtitle,stats=[],rows=[],icon}) {
  const height = 245 + 54 * rows.length;
  const label = (x,y,value,size,color='#f5f5f1',bold=false) => '<text x="'+x+'" y="'+y+'" font-family="DejaVu Sans" font-size="'+size+'" fill="'+color+'" font-weight="'+(bold?'bold':'normal')+'">'+escape(value)+'</text>';
  const rect = (x,y,w,h,r,fill,stroke='none') => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'"/>';
  const photo=(uri,x,y,r,id)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(r+2)+'" fill="#737e76"/><defs><clipPath id="'+id+'"><circle cx="'+x+'" cy="'+y+'" r="'+r+'"/></clipPath></defs>'+(uri?'<image x="'+(x-r)+'" y="'+(y-r)+'" width="'+(2*r)+'" height="'+(2*r)+'" href="'+uri+'" clip-path="url(#'+id+')"/>':'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#4d5852"/>');
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="'+height+'"><defs><linearGradient id="bg" x2=".8" y2="1"><stop stop-color="#313932"/><stop offset="1" stop-color="#101312"/></linearGradient></defs>'+rect(0,0,960,height,0,'url(#bg)')+(icon?photo(icon,60,50,28,'guild'):rect(32,22,56,56,16,'#edd5da')+label(44,59,'02',26,'#51363f',true))+label(104,48,'ZERO TWO',24,undefined,true)+label(105,72,kind.toUpperCase(),15,'#b9beb7');
  stats.slice(0,3).forEach(([name,value],i)=>{const x=496+i*147;svg+=rect(x-15,31,1,43,0,'#58605b')+label(x,53,clip(value,10),25)+label(x,76,name.toUpperCase(),13,'#b9beb7');});
  svg+=rect(32,105,896,height-132,24,'#212623','#414942')+label(60,143,clip(subtitle,56),18,'#c0c7bf')+label(60,198,clip(title,30),40,undefined,true);
  rows.forEach(([name,value,photos=[]],i)=>{const y=222+i*54;svg+=rect(61,y,838,1,0,'#39403b')+photos.map((uri,j)=>photo(uri,83+j*26,y+28,16,'p'+i+'-'+j)).join('')+label(photos.length?83+photos.length*26:64,y+36,clip(name,photos.length?27:34),23)+ '<g text-anchor="end">'+label(891,y+36,clip(value,19),22,'#edb9c8',true)+'</g>';});
  svg+='</svg>';
  const key=createHash('sha256').update(svg).digest('hex').slice(0,20);
  if(!cache.has(key)){if(cache.size>=32)cache.delete(cache.keys().next().value);cache.set(key,new Resvg(svg,{font}).render().asPng());}
  return {name:'gincana-'+key+'.png',attachment:cache.get(key)};
}
export function addCard(box, options) {
  const {guild,...data}=options;
  const file=guild?{name:'gincana-card.png',attachment:Readable.from((async function*(){
    const portraits=await resolvePortraits(guild,data.rows||[]);
    yield makeCard({...data,...portraits}).attachment;
  })())}:makeCard(data);
  box.addMediaGalleryComponents(g=>g.addItems(i=>i.setURL('attachment://'+file.name).setDescription(options.kind+' · '+options.title)));
  return file;
}
