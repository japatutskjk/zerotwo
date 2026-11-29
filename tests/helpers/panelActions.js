// Percorre a UI real e resolve também ações que passaram de botão para dropdown.
// Inclui o catálogo de seções da configuração; somente opções realmente renderizadas.
// Os testes de domínio usam o destino; os testes minimal exercitam o dispatcher real.
export function panelControls(p){const result=[];const scan=n=>{n=n.toJSON?.()||n;result.push(n);if(n.type===3&&n.custom_id?.startsWith('ux1:'))for(const o of n.options)result.push({type:2,custom_id:o.value,label:o.label,emoji:o.emoji,disabled:o.description?.startsWith('Indisponível')});if(n.type===3&&n.custom_id?.startsWith('config:')&&n.custom_id.split(':')[2]==='section')for(const o of n.options)result.push({type:2,custom_id:n.custom_id.replace(':section:',':'+o.value+':'),label:o.label,emoji:o.emoji});for(const c of n.components||[])scan(c);if(n.accessory)scan(n.accessory);};for(const n of p.components||[])scan(n);return result;}
export const findPanelControl=(p,a)=>panelControls(p).find(n=>n.custom_id?.split(':')[n.custom_id.startsWith('mp1:')?3:2]===a);
export const findPanelAction=(p,a)=>findPanelControl(p,a)?.custom_id;
