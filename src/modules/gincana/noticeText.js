import {emojis} from '../../services/emojis.js';

const catalog=new Map();
for(const [alias,item] of Object.entries(emojis)){
 const tag='<'+(item.animated?'a':'')+':'+item.name+':'+item.id+'>';
 for(const key of [alias,item.name,item.id])catalog.set(key.toLowerCase(),tag);
}
export function noticeText(value){
 const source=String(value??'').replace(/\\([*`#<>])/g,'$1').replace(/\\(?=\r?\n)/g,'');
 // Keep code examples, user mentions and channel mentions intact.
 return source.replace(/```[\s\S]*?```|`[^`\n]*`|<a?:([\w]+):(\d+)>|<[^>\n]+>|:([\w]+):|\b(\d{17,20})\b/g,(token,name,id,alias,bare)=>
   catalog.get(id)||catalog.get((name||alias||bare||'').toLowerCase())||token);
}
