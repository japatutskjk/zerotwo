import {findPanelAction} from './helpers/panelActions.js';
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { EventEmitter } from 'node:events';

const testRoot = process.env.KYOTA_TEST_ROOT || tmpdir();
const directory = mkdtempSync(join(testRoot, 'kyota-tests-'));
process.env.KYOTA_DATA_DIR = directory;
process.env.OWNER_ID = '552998514154799115';
const config = await import('../src/services/guildConfig.js');
const service = await import('../src/services/gincanaService.js');
const store = await import('../src/services/gincanaStore.js');
const gincana = await import('../src/commands/utilitys/gincana.js');
const settings = await import('../src/commands/utilitys/config.js');
const { askInChat } = await import('../src/services/chatPrompt.js');
const { MessageFlags } = await import('discord.js');
const owner = '111111111111111111';
const user = '222222222222222222';
const other = '333333333333333333';
const role = '444444444444444444';
function guild(id) {
  const roles = new Set();
  return { id, ownerId: owner, roles, members: {fetch: async value => ({id: typeof value === 'string' ? value : value.user, user:{bot:false},roles:{cache:roles}})} };
}
function message(g, userId = owner) {
  const outputs=[];
  return {guild:g,guildId:g.id,author:{id:userId},outputs,reply:async value=>{outputs.push(value)},channel:{id:'channel',guildId:g.id,send:async value=>{outputs.push(value);return {edit:async payload=>{outputs.push(payload)}}}}};
}
function getId(payload,action){return findPanelAction(payload,action);}

function menuHas(view,action){return view.components.some(c=>c.toJSON().components?.some(row=>row.components?.some(n=>n.options?.some(o=>o.value===action))));}
function interaction(g, userId, customId, values=[]) {
  const result=[];
  const value={guild:g,guildId:g.id,user:{id:userId},customId,values,channelId:'channel',channel:{id:'channel'},isMessageComponent:()=>true,isModalSubmit:()=>false,result,
    deferReply:async payload=>{value.deferred=true;result.push(payload)},followUp:async payload=>{result.push(payload)},fetchReply:async()=>({edit:async()=>{}}),
    reply:async payload=>{value.replied=true;result.push(payload)},
    update:async payload=>{value.replied=true;result.push(payload)},
    deferUpdate:async()=>{value.deferred=true},
    editReply:async payload=>{result.push(payload)}};
  return value;
}

function start(id){store.changeEvents(id,events=>{events[0].status='running'});}
async function click(g,userId,view,action,values=[]){const direct=getId(view,action),id=direct||getId(view,'navigate');assert.ok(id,'Controle não encontrado: '+action);const i=interaction(g,userId,id,direct?values:[action]);await gincana.handleGincanaInteraction(i);return i;}

// Fase E: o motivo obrigatório é coletado em modal privado antes da confirmação.
let reasonSerial=0;
async function justify(g,view){const open=interaction(g,owner,getId(view,'adjustreason'));open.showModal=async value=>{open.modal=value.toJSON()};await gincana.handleGincanaInteraction(open);assert.ok(open.modal);const submit=interaction(g,owner,open.modal.custom_id);submit.id='reason-'+(++reasonSerial);submit.isMessageComponent=()=>false;submit.isModalSubmit=()=>true;submit.fields={getTextInputValue:()=> 'Ajuste de teste justificado'};await gincana.handleGincanaInteraction(submit);const result=submit.result.find(value=>value.components?.length);assert.ok(result);return result;}

async function saveSettings(g,userId,view){const i=interaction(g,userId,getId(view,'save'));await settings.handleConfigInteraction(i);return i;}

after(()=>{
  const resolved = realpathSync(directory);
  assert.equal(dirname(resolved),realpathSync(testRoot));
  assert.ok(basename(resolved).startsWith('kyota-tests-'));
  rmSync(resolved,{recursive:true});
});

test('configuração começa desativada, é isolada e reconhece somente os donos',async()=>{
  const g=guild('config');
  assert.equal(config.readGincanaConfig(g.id).enabled,false);
  assert.equal(config.isOwner(g,owner),true);
  assert.equal(config.isOwner(g,process.env.OWNER_ID),true);
  assert.equal(config.isOwner(g,user),false);
  await assert.rejects(config.requireGincanaAdmin(g,owner),/desativada/);
  config.setGincanaConfig(g.id,{enabled:true,adminUserId:user});
  await config.requireGincanaAdmin(g,user);
  assert.equal(config.readGincanaConfig('outro').enabled,false);
  await assert.rejects(config.requireGincanaAdmin(g,other),/acesso/);
  config.setGincanaConfig(g.id,{adminUserId:null,adminRoleId:role});
  g.roles.add(role); await config.requireGincanaAdmin(g,other);
  g.roles.clear(); await assert.rejects(config.requireGincanaAdmin(g,other),/acesso/);
});

test('equipes, nomes com espaços, líder, exclusividade, pontos e remoção',()=>{
  const id='logic';
  const a=service.createTeam(id,'Equipe Azul');
  service.createTeam(id,'Equipe Vermelha');
  assert.throws(()=>service.createTeam(id,'equipe azul'),/existe/);
  start(id); const e=service.getEvent(id);
  service.updateMember(id,e.id,'Equipe Azul','leader',user);
  service.updateMember(id,e.id,'Equipe Azul','add',other);
  assert.throws(()=>service.updateMember(id,e.id,'Equipe Vermelha','add',user),/outra equipe/);
  assert.equal(service.changePoints(id,e.id,'Equipe Azul','add',10),2);
  service.changePoints(id,e.id,`<@${user}>`,'remover',3);
  let event=service.getEvent(id);
  assert.equal(event.scores[user],7);assert.equal(event.scores[other],10);
  assert.equal(service.teamPoints(event,event.teams[0]),17);
  assert.throws(()=>service.changePoints(id,e.id,'Equipe Azul','add',0),/maior que zero/);
  assert.throws(()=>service.changePoints(id,e.id,'Equipe Azul','add',1.5),/inteiro/);
  assert.throws(()=>service.changePoints(id,e.id,'Equipe Azul','add',Number.MAX_SAFE_INTEGER),/limite/);
  assert.equal(service.getEvent(id).scores[user],7);
  service.updateMember(id,e.id,a.teamId,'remove',user);
  assert.equal(service.getEvent(id).teams[0].leaderId,null);
  assert.equal(service.getEvent(id).scores[user],7);
  service.updateMember(id,e.id,'Equipe Vermelha','add',user);
  assert.equal(service.getEvent(id).scores[user],7);
  service.changePoints(id,e.id,user,'remover',10);
  assert.equal(service.getEvent(id).scores[user],-3);
  service.deleteTeam(id,e.id,'Equipe Vermelha');
  assert.equal(service.getEvent(id).teams.length,1);
  assert.equal(service.getEvent(id).scores[user],-3);
});

test('comandos e painel compartilham dados; comandos desativados não escrevem',async()=>{
 const g=guild('commands'),m=message(g);await gincana.default.execute(m,['criar','Azul']);assert.equal(service.getEvent(g.id),null);
 config.setGincanaConfig(g.id,{enabled:true,gincanaFlowVersion:0});await gincana.default.execute(m,['criar','Equipe','Azul']);start(g.id);
 await gincana.default.execute(m,['equipe','Equipe','Azul','adicionar',user]);await gincana.default.execute(m,['pontos','add','Equipe','Azul','10']);assert.equal(service.getEvent(g.id).scores[user],0);
 const justified=await justify(g,m.outputs.at(-1));await click(g,owner,justified,'confirm');assert.equal(service.getEvent(g.id).scores[user],10);
 await gincana.default.execute(m,['equipe','Equipe','Azul']);const panel=m.outputs.at(-1);assert.ok(panel.flags&MessageFlags.IsComponentsV2);
 for(const action of ['create','delete','add','remove','leader'])assert.ok(getId(panel,action));
 const outsider=interaction(g,other,getId(panel,'delete'));await gincana.handleGincanaInteraction(outsider);assert.match(outsider.result[0].content,/Somente/);
 const deletion=await click(g,owner,panel,'delete');const confirmId=getId(deletion.result[0],'confirm');config.setGincanaConfig(g.id,{enabled:false});
 const revoked=interaction(g,owner,confirmId);await gincana.handleGincanaInteraction(revoked);assert.match(revoked.result[0].content,/desativada/);assert.equal(service.getEvent(g.id).teams.length,1);
 config.setGincanaConfig(g.id,{enabled:true});const confirmed=interaction(g,owner,confirmId);await gincana.handleGincanaInteraction(confirmed);assert.equal(service.getEvent(g.id).teams.length,0);
});

test('config CV2 ativa, desativa e impede administradores comuns de configurar',async()=>{
 const g=guild('config-ui'),m=message(g);await settings.default.execute(m,['gincana']);const panel=m.outputs[0];assert.ok(panel.flags&MessageFlags.IsComponentsV2);
 const enableId=getId(panel,'enable'),denied=interaction(g,user,enableId);await settings.handleConfigInteraction(denied);assert.equal(config.readGincanaConfig(g.id).enabled,false);
 const enable=interaction(g,owner,enableId);await settings.handleConfigInteraction(enable);assert.equal(config.readGincanaConfig(g.id).enabled,false);await saveSettings(g,owner,enable.result[0]);assert.equal(config.readGincanaConfig(g.id).enabled,true);
 const admins=interaction(g,owner,getId(enable.result[0],'admins'));await settings.handleConfigInteraction(admins);assert.ok(getId(admins.result[0],'role'));assert.ok(getId(admins.result[0],'user'));
 const disable=interaction(g,owner,getId(enable.result[0],'disable'));await settings.handleConfigInteraction(disable);assert.equal(config.readGincanaConfig(g.id).enabled,true);await saveSettings(g,owner,disable.result[0]);assert.equal(config.readGincanaConfig(g.id).enabled,false);
});

test('solicitação privada coleta nome no chat, pode cancelar e trata timeout',async()=>{
  const run=async(input)=>{
    const collector=new EventEmitter();collector.stop=()=>{};
    const i=interaction(guild('prompt'),owner,'unused');i.channelId='c';i.channel={createMessageCollector:()=>collector};let applied;
    const task=askInChat(i,'Envie o nome.',async value=>{applied=value;return 'Salvo';});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(i.result[0].flags,MessageFlags.Ephemeral);
    if(input===null)collector.emit('end',new Map());else collector.emit('collect',{content:input,deletable:true,delete:async()=>{}});
    await task;return {i,applied};
  };
  assert.equal((await run('Azul')).applied,'Azul');
  const cancel=await run('cancelar');assert.equal(cancel.applied,undefined);assert.match(cancel.i.result.at(-1).content,/cancelada/);
  const timeout=await run(null);assert.equal(timeout.applied,undefined);assert.match(timeout.i.result.at(-1).content,/Tempo/);
});

test('dados persistidos mantêm formato anterior e alterações são atômicas',()=>{
  store.changeEvents('legacy',events=>events.push({id:'old',name:'Antiga',teams:[{id:'t',name:'Azul',leaderId:null,members:[user]}]}));
  service.changePoints('legacy','old','Azul','add',5);
  assert.equal(service.getEvent('legacy').scores[user],5);
  const data=JSON.parse(readFileSync(join(directory,'gincanas.json'),'utf8'));
  assert.equal(data.legacy[0].scores[user],5);
  assert.throws(()=>store.changeEvents('legacy',events=>{events[0].name='Não salvar';throw Error('falha')}));
  assert.equal(service.getEvent('legacy').name,'Antiga');
});

test('cargo e ID são configurados no chat com revalidação de autorização',async()=>{
  const g=guild('admin-config'),m=message(g);
  g.roles={fetch:async id=>({id,managed:false})};
  config.setGincanaConfig(g.id,{enabled:true});
  await settings.default.execute(m,['gincana']);
  const nav=interaction(g,owner,getId(m.outputs[0],'admins'));await settings.handleConfigInteraction(nav);const panel=nav.result[0];
  const send=async(action,input,before)=>{
    const click=interaction(g,owner,getId(panel,action));click.channelId='channel';
    const collector=new EventEmitter();collector.stop=()=>{};
    click.channel={createMessageCollector:()=>collector};
    const task=settings.handleConfigInteraction(click);
    await new Promise(resolve=>setImmediate(resolve));
    before?.();
    collector.emit('collect',{content:input,deletable:false});
    await task;return click;
  };
  await send('role',`<@&${role}>`);await saveSettings(g,owner,m.outputs.at(-1));assert.equal(config.readGincanaConfig(g.id).adminRoleId,role);
  await send('user',user);await saveSettings(g,owner,m.outputs.at(-1));assert.equal(config.readGincanaConfig(g.id).adminUserId,user);
  await send('user',other,()=>{g.ownerId='999999999999999999'});
  assert.equal(config.readGincanaConfig(g.id).adminUserId,user);
});

test('remoção por comando exige confirmação e mantém a mensagem em CV2',async()=>{
  const g=guild('delete-command'),m=message(g);
  config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Azul');
  await gincana.default.execute(m,['remover','Azul']);
  assert.equal(service.getEvent(g.id).teams.length,1);
  const confirmation=m.outputs.at(-1);
  const click=interaction(g,owner,getId(confirmation,'confirm'));
  await gincana.handleGincanaInteraction(click);
  assert.equal(service.getEvent(g.id).teams.length,0);
  assert.equal(click.result.at(-1).components[0].toJSON().type,17);
});

test('números seguem a criação, nomes continuam válidos e exclusão não reutiliza número',()=>{
  const id='numbers';const a=service.createTeam(id,'Vermelha');const b=service.createTeam(id,'Azul');
  let event=service.getEvent(id);
  assert.equal(service.findTeam(event,'1').id,a.teamId);assert.equal(service.findTeam(event,'#2').id,b.teamId);
  assert.equal(service.findTeam(event,'vermelha').id,a.teamId);
  service.deleteTeam(id,event.id,'1');service.createTeam(id,'Verde');event=service.getEvent(id);
  assert.deepEqual(event.teams.map(team=>team.number),[2,3]);
  service.updateMember(id,event.id,'3','add',user);start(id);service.changePoints(id,event.id,'3','add',4);
  assert.equal(service.getEvent(id).scores[user],4);
  store.changeEvents('legacy-number',events=>events.push({id:'old',name:'Antiga',teams:[{id:'a',name:'A',members:[]},{id:'b',name:'B',members:[]}]}));
  assert.deepEqual(service.getEvent('legacy-number').teams.map(team=>team.number),[1,2]);
  assert.deepEqual(service.getEvent('legacy-number').teams.map(team=>team.number),[1,2]);
});

test('membros e líderes recebem painel próprio; admin tem precedência',async()=>{
  const g=guild('profiles');config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Vermelha');
  const event=service.getEvent(g.id);service.updateMember(g.id,event.id,'1','leader',user);service.updateMember(g.id,event.id,'1','add',other);
  for(const [id,title] of [[owner,'administrador'],[user,'líder'],[other,'membro']]){
    const m=message(g,id);await gincana.default.execute(m,[]);const panel=m.outputs[0];
    const serialized=JSON.stringify(panel.components[0].toJSON());assert.ok(serialized.includes('Painel '+(title==='administrador'?'do administrador':title==='líder'?'do líder':'do membro')));
    assert.equal(menuHas(panel,'points'),title==='administrador');
    if(title!=='administrador')for(const action of ['teams','ranking'])assert.ok(getId(panel,action));if(title!=='administrador')assert.ok(menuHas(panel,'leave'));
  }
  config.setGincanaConfig(g.id,{adminUserId:user});const m=message(g,user);await gincana.default.execute(m,[]);assert.ok(menuHas(m.outputs[0],'points'));
  const outsider=message(g,'555555555555555555');await gincana.default.execute(outsider,[]);
  assert.equal(menuHas(outsider.outputs[0],'leave'),false);
});

test('saída tem confirmação visível, cancelamento e só remove o próprio usuário',async()=>{
  const g=guild('leave');config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Azul');
  const event=service.getEvent(g.id);service.updateMember(g.id,event.id,'1','leader',user);service.updateMember(g.id,event.id,'1','add',other);start(g.id);service.changePoints(g.id,event.id,user,'add',10);
  const m=message(g,user);await gincana.default.execute(m,[]);const panel=m.outputs[0];
  const leave=interaction(g,user,getId(panel,'navigate'),['leave']);await gincana.handleGincanaInteraction(leave);
  assert.equal(leave.result[0].components[0].toJSON().type,17);assert.equal(leave.result[0].flags,undefined);
  assert.equal(service.getEvent(g.id).teams[0].members.length,2);
  const cancel=interaction(g,user,getId(leave.result[0],'cancelconfirm'));await gincana.handleGincanaInteraction(cancel);assert.equal(service.getEvent(g.id).teams[0].members.length,2);
  const again=interaction(g,user,getId(panel,'navigate'),['leave']);await gincana.handleGincanaInteraction(again);
  const confirmed=interaction(g,user,getId(again.result[0],'confirm'));confirmed.followUp=async payload=>confirmed.result.push(payload);
  await gincana.handleGincanaInteraction(confirmed);
  const saved=service.getEvent(g.id);assert.deepEqual(saved.teams[0].members,[other]);assert.equal(saved.teams[0].leaderId,null);assert.equal(saved.scores[user],10);
});

test('visualização e ranking privados funcionam; painel antigo não preserva acesso admin',async()=>{
 const g=guild('view');config.setGincanaConfig(g.id,{enabled:true,adminUserId:user});service.createTeam(g.id,'Azul');const event=service.getEvent(g.id);service.updateMember(g.id,event.id,'1','add',user);
 const m=message(g,user);await gincana.default.execute(m,['equipe','1']);const panel=m.outputs[0];const adminButton=getId(panel,'delete');config.setGincanaConfig(g.id,{adminUserId:null});
 const denied=interaction(g,user,adminButton);await gincana.handleGincanaInteraction(denied);assert.match(denied.result[0].content,/exclusiva/);assert.equal(service.getEvent(g.id).teams.length,1);
 const fresh=message(g,user);await gincana.default.execute(fresh,[]);const teams=await click(g,user,fresh.outputs[0],'teams');assert.equal(teams.result[0].components[0].toJSON().type,17);
 const rank=await click(g,user,fresh.outputs[0],'ranking');assert.equal(rank.result[0].flags,MessageFlags.Ephemeral);assert.equal(rank.result[1].components[0].toJSON().type,17);
 const ranking=message(g,user);await gincana.default.execute(ranking,['ranking']);assert.equal(ranking.outputs[0].components[0].toJSON().type,17);
});

test('layout usa divisórias, catálogo, banner e miniatura sem aumentar o rodapé',async()=>{
  const g=guild('layout');g.iconURL=()=> 'https://cdn.discordapp.com/embed/avatars/0.png';
  config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Equipe Azul');
  const m=message(g);m.author.username='pessoa_teste';m.author.displayAvatarURL=()=> 'https://cdn.discordapp.com/embed/avatars/1.png';
  await gincana.default.execute(m,[]);const json=m.outputs[0].components[0].toJSON();
  assert.equal(json.components[0].type,9);assert.equal(json.components[0].accessory.type,11);assert.ok(JSON.stringify(json).includes('https://cdn.discordapp.com/embed/avatars/0.png'));assert.ok(!JSON.stringify(json).includes('https://cdn.discordapp.com/embed/avatars/1.png')); 
  assert.ok(json.components.filter(item=>item.type===14).length>=1);assert.ok(json.components.filter(item=>item.type===14).length<=3);
  const foot=json.components.at(-1);assert.equal(foot.type,10);assert.match(foot.content,/Comando executado por:/);assert.equal(foot.accessory,undefined);
  let count=0,characters=0;
  const visit=node=>{count++;if(node.content)characters+=node.content.length;if(node.custom_id)assert.ok(node.custom_id.length<=100);if(node.accessory)visit(node.accessory);for(const child of node.components??[])visit(child)};
  visit(json);assert.ok(count<=40);assert.ok(characters<=4000);
});

test('ajuda navega catálogo → administração → gincana e permite voltar',async()=>{
  const help=await import('../src/commands/utilitys/ajuda.js');
  const g=guild('help'),m=message(g,user);
  await help.default.execute(m);const initial=m.outputs[0];assert.equal(initial.flags,MessageFlags.IsComponentsV2);
  const select=interaction(g,user,getId(initial,'catalogo-select'),['administracao']);await help.handleHelpInteraction(select);
  const administration=select.result[0];assert.ok(getId(administration,'gincana'));
  const click=interaction(g,user,getId(administration,'gincana'));await help.handleHelpInteraction(click);
  const commands=click.result[0];const rendered=JSON.stringify(commands.components[0].toJSON());
  assert.ok(rendered.includes('Desativada'));for(const value of ['zero.gincana criar','zero.gincana pontos add','zero.config gincana'])assert.ok(!rendered.includes(value),'Ajuda de membro não deve exibir comando administrativo: '+value);
  const back=interaction(g,user,getId(commands,'administracao'));await help.handleHelpInteraction(back);assert.ok(getId(back.result[0],'gincana'));
  const home=interaction(g,user,getId(back.result[0],'catalogo'));await help.handleHelpInteraction(home);assert.ok(getId(home.result[0],'catalogo-select'));
  const outsider=interaction(g,other,getId(initial,'catalogo-select'),['administracao']);await help.handleHelpInteraction(outsider);assert.equal(outsider.result[0].flags,MessageFlags.Ephemeral);const shared=outsider.result.find(p=>p.components);assert.ok(getId(shared,'gincana'));assert.notEqual(getId(shared,'gincana'),getId(administration,'gincana'));
});

const accessV2=await import('../src/modules/gincana/access.js');
const rankV2=await import('../src/modules/gincana/rankingService.js');
const pointsV2=await import('../src/modules/gincana/pointsService.js');
const eventsV2=await import('../src/modules/gincana/eventService.js');
const missionsV2=await import('../src/modules/gincana/missionService.js');
const contextV2=await import('../src/modules/gincana/operationContext.js');
const startupV2=await import('../src/modules/gincana/startup.js');

test('whitelist migra all, aceita multicanais, herda threads e mantém bypass exclusivo da gincana',async()=>{
 const g=guild('acl-v2');g.channels={cache:new Map([['a',{}],['b',{}]])};
 config.setGincanaConfig(g.id,{enabled:true});assert.deepEqual(config.readGincanaConfig(g.id).commandChannels,{mode:'all',ids:[]});
 await accessV2.requireAccess(g,user,{id:'c'});
 config.setGincanaConfig(g.id,{commandChannels:{mode:'selected',ids:['a','b']}});
 for(const id of ['a','b'])await accessV2.requireAccess(g,user,{id});
 await accessV2.requireAccess(g,user,{id:'thread',parentId:'a',isThread:()=>true});
 await assert.rejects(accessV2.requireAccess(g,user,{id:'category-child',parentId:'a',isThread:()=>false}),/autorizados/);
 await assert.rejects(accessV2.requireAccess(g,user,{id:'thread',parentId:'c',isThread:()=>true}),/autorizados/);
 await accessV2.requireAccess(g,owner,{id:'c'});await accessV2.requireAccess(g,process.env.OWNER_ID,{id:'c'});
 config.setGincanaConfig(g.id,{adminUserId:user});await accessV2.requireAccess(g,user,{id:'c'});
 config.setGincanaConfig(g.id,{adminUserId:null,adminRoleId:role});g.roles.add('extra-role');g.roles.add(role);await accessV2.requireAccess(g,user,{id:'c'});
 g.roles.delete(role);await assert.rejects(accessV2.requireAccess(g,user,{id:'c'}),/autorizados/);
 const configMessage=message(g,user);await settings.default.execute(configMessage,['gincana']);assert.match(configMessage.outputs[0].content,/Somente/);
 config.setGincanaConfig(g.id,{commandChannels:{mode:'selected',ids:[]}});await assert.rejects(accessV2.requireAccess(g,user,{id:'a'}),/Nenhum canal/);
 assert.deepEqual(config.readGincanaConfig('untouched').commandChannels,{mode:'all',ids:[]});
});

test('config adiciona conjuntos sem substituir, remove apagados e confirma restrição vazia',async()=>{
 const g=guild('channels-ui');g.channels={fetch:async id=>id==='deleted'?null:{id,guildId:g.id,type:0}};
 const m=message(g);await settings.default.execute(m,['gincana']);
 const channels=interaction(g,owner,getId(m.outputs[0],'channels'));await settings.handleConfigInteraction(channels);
 const add=interaction(g,owner,getId(channels.result[0],'addchannels'));await settings.handleConfigInteraction(add);
 const selectId=getId(add.result[0],'channelsadd');
 await settings.handleConfigInteraction(interaction(g,owner,selectId,['a','b']));const staged=interaction(g,owner,selectId,['b','c']);await settings.handleConfigInteraction(staged);assert.deepEqual(config.readGincanaConfig(g.id).commandChannels.ids,[]);await saveSettings(g,owner,staged.result[0]);
 assert.deepEqual(config.readGincanaConfig(g.id).commandChannels.ids,['a','b','c']);
 const removeNav=interaction(g,owner,getId(channels.result[0],'removechannels'));await settings.handleConfigInteraction(removeNav);
 const removeId=getId(removeNav.result[0],'channelsremove');const removal=interaction(g,owner,removeId,['a','b','c']);await settings.handleConfigInteraction(removal);await saveSettings(g,owner,removal.result[0]);
 assert.equal(config.readGincanaConfig(g.id).commandChannels.ids.length,0);
 const restrict=interaction(g,owner,getId(channels.result[0],'restrict'));await settings.handleConfigInteraction(restrict);assert.equal(config.readGincanaConfig(g.id).commandChannels.mode,'all');
 const restriction=interaction(g,owner,getId(restrict.result[0],'confirmrestrict'));await settings.handleConfigInteraction(restriction);await saveSettings(g,owner,restriction.result[0]);assert.equal(config.readGincanaConfig(g.id).commandChannels.mode,'selected');
 config.setGincanaConfig(g.id,{commandChannels:{mode:'selected',ids:['deleted']}});
 const removeDeleted=interaction(g,owner,removeId,['deleted']);await settings.handleConfigInteraction(removeDeleted);const empty=interaction(g,owner,getId(removeDeleted.result[0],'confirmrestrict'));await settings.handleConfigInteraction(empty);await saveSettings(g,owner,empty.result[0]);assert.deepEqual(config.readGincanaConfig(g.id).commandChannels.ids,[]);
});

test('canal revogado bloqueia painel antigo e ajuda/ping continuam independentes',async()=>{
 const g=guild('stale-channel');config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Azul');
 const m=message(g,user);await gincana.default.execute(m,[]);const panel=m.outputs[0];
 config.setGincanaConfig(g.id,{commandChannels:{mode:'selected',ids:['elsewhere']}});
 const stale=await click(g,user,panel,'teams');assert.match(stale.result[0].content,/autorizados/);
 const help=await import('../src/commands/utilitys/ajuda.js');const h=message(g,user);await help.default.execute(h);assert.equal(h.outputs[0].components[0].toJSON().type,17);
 const ping=await import('../src/commands/utilitys/ping.js');await ping.default.execute(h);assert.equal(h.outputs.at(-1).content,'Pong!');
});

test('ranking puro pagina 25 equipes em 10/10/5 e 50 membros em cinco páginas',()=>{
 const event={scores:{},teams:Array.from({length:25},(_,i)=>({id:String(i),number:i+1,name:'Equipe '+i,bonus:0,members:i===0?Array.from({length:50},(_,j)=>String(100+j)):[]}))};
 for(const id of event.teams[0].members)event.scores[id]=5;
 const teams=rankV2.ranking(event),members=rankV2.ranking(event,'membros');
 assert.deepEqual([0,1,2].map(p=>rankV2.paginate(teams,p).items.length),[10,10,5]);assert.equal(rankV2.paginate(members,0).pages,5);
 assert.equal(rankV2.paginate(teams,999).page,2);assert.equal(rankV2.paginate(teams,-2).page,0);assert.equal(rankV2.paginate([],NaN).pages,1);
 assert.equal(teams[1].number,2);assert.equal(members[0].id,'100');
});

test('ranking público é estático e duas pessoas abrem sessões privadas independentes',async()=>{
 const g=guild('public-ranking');config.setGincanaConfig(g.id,{enabled:true});for(let i=0;i<25;i++)service.createTeam(g.id,'Equipe '+i);
 const m=message(g,user);await gincana.default.execute(m,['ranking']);const view=m.outputs[0];
 const raw=JSON.stringify(view.components[0].toJSON());let id;
 for(const item of view.components[0].toJSON().components)for(const c of item.components||[])if(c.custom_id?.startsWith('g2pub:'))id=c.custom_id;
 assert.ok(id);const sessions=[];
 for(const person of [user,other]){const i=interaction(g,person,id);await gincana.handleGincanaInteraction(i);assert.equal(i.result[0].flags,MessageFlags.Ephemeral);sessions.push(i.result[1]);}
 const p1=await click(g,user,sessions[0],'ranknext');assert.ok(JSON.stringify(p1.result[0].components[0].toJSON()).includes('página 2/3'));
 assert.equal(JSON.stringify(view.components[0].toJSON()),raw);assert.ok(JSON.stringify(sessions[1].components[0].toJSON()).includes('página 1/3'));
});

test('pontos por integrante, bônus fixo, clique duplo e snapshot obsoleto',()=>{
 const id='points-v2';service.createTeam(id,'Azul');start(id);const e=service.getEvent(id);
 for(const person of [user,other,owner])service.updateMember(id,e.id,'1','add',person);
 const request=pointsV2.previewPoints(service.getEvent(id),'1','add',10);assert.equal(request.impact,30);
 const ctx={operationId:'once',actorId:owner,type:'points'};pointsV2.applyPoints(id,request,ctx);pointsV2.applyPoints(id,request,ctx);
 let event=service.getEvent(id);assert.equal(service.teamPoints(event,event.teams[0]),30);assert.equal(event.transactions.filter(t=>t.id==='once').length,1);
 const bonus=pointsV2.previewPoints(event,'1','bonus',10);pointsV2.applyPoints(id,bonus,{operationId:'bonus',actorId:owner,type:'bonus'});
 event=service.getEvent(id);assert.equal(service.teamPoints(event,event.teams[0]),40);assert.equal(event.scores[user],10);
 const stale=pointsV2.previewPoints(event,'1','add',5);service.updateMember(id,e.id,'1','remove',other);assert.throws(()=>pointsV2.applyPoints(id,stale,{operationId:'stale'}),/mudaram/);
 service.createTeam(id,'Vermelha');service.updateMember(id,e.id,'2','add',other);event=service.getEvent(id);assert.equal(service.teamPoints(event,event.teams[1]),10);assert.equal(event.teams[0].bonus,10);
 service.deleteTeam(id,e.id,'1');event=service.getEvent(id);assert.equal(event.deletedTeams[0].bonus,10);assert.ok(event.transactions.length);
});

test('missão só premia uma vez, limite de vencedores e ciclo do evento bloqueiam pontos',()=>{
 const id='mission-v2';const eventId=eventsV2.createEvent(id,'Guerra de Clãs');service.createTeam(id,'Azul');service.createTeam(id,'Vermelha');
 assert.equal(service.getEvent(id).status,'preparation');assert.throws(()=>pointsV2.previewPoints(service.getEvent(id),'1','bonus',10),/andamento/);
 eventsV2.transitionEvent(id,eventId,'iniciar');const mid=missionsV2.createMission(id,eventId,'Caça',10,'Ache o item',1);missionsV2.updateMission(id,eventId,mid,'abrir');
 missionsV2.updateMission(id,eventId,mid,'premiar','1',{operationId:'award-once',actorId:owner,type:'award'});missionsV2.updateMission(id,eventId,mid,'premiar','1',{operationId:'award-once',actorId:owner,type:'award'});
 assert.equal(service.getEvent(id).teams[0].bonus,10);assert.throws(()=>missionsV2.updateMission(id,eventId,mid,'premiar','1',{operationId:'different'}),/já recebeu/);
 assert.throws(()=>missionsV2.updateMission(id,eventId,mid,'premiar','2'),/limite/);
 eventsV2.transitionEvent(id,eventId,'pausar');assert.throws(()=>missionsV2.updateMission(id,eventId,mid,'premiar','2'),/andamento/);
 eventsV2.transitionEvent(id,eventId,'retomar');eventsV2.transitionEvent(id,eventId,'finalizar');const final=service.getEvent(id);assert.equal(final.history[0].ranking[0].points,10);
 assert.throws(()=>service.createTeam(id,'Terceira'),/leitura/);assert.throws(()=>eventsV2.transitionEvent(id,eventId,'reabrir',false),/dono/);
 eventsV2.transitionEvent(id,eventId,'reabrir',true,'Correção autorizada');assert.equal(service.getEvent(id).status,'paused');assert.equal(service.getEvent(id).history[0].ranking[0].points,10);
});

test('migração é idempotente e preserva IDs, números, pontos, liderança e canais após releitura',()=>{
 const e=service.getEvent('legacy');const before={id:e.id,teams:e.teams.map(t=>[t.id,t.number,t.leaderId,t.members]),scores:e.scores};startupV2.initializeData();startupV2.initializeData();const after=service.getEvent('legacy');
 assert.deepEqual({id:after.id,teams:after.teams.map(t=>[t.id,t.number,t.leaderId,t.members]),scores:after.scores},before);assert.equal(after.schemaVersion,2);assert.equal(after.teams[0].bonus,0);
 const raw=JSON.parse(readFileSync(join(directory,'config.json'),'utf8'));assert.deepEqual(raw['acl-v2'].gincana.commandChannels,{mode:'selected',ids:[]});
});

test('modais CV2 validam token, evento e reenvio; formulários paralelos não trocam add/remover',async()=>{
 const g=guild('modal-v2');config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Azul');start(g.id);const event=service.getEvent(g.id);service.updateMember(g.id,event.id,'1','add',user);
 const m=message(g);await gincana.default.execute(m,[]);const pointPage=await click(g,owner,m.outputs[0],'points');
 const openForm=async(action)=>{const i=interaction(g,owner,getId(pointPage.result[0],action));i.showModal=async modal=>{i.modal=modal.toJSON()};await gincana.handleGincanaInteraction(i);assert.ok(i.modal);return i.modal;};
 const add=await openForm('pointsadd');await openForm('pointsremove');
 const submit=interaction(g,owner,add.custom_id);submit.isMessageComponent=()=>false;submit.isModalSubmit=()=>true;submit.id='submission-one';submit.fields={getTextInputValue:id=>({target:'1',amount:'10',reason:'Ajuste manual testado'})[id]};await gincana.handleGincanaInteraction(submit);
 const privatePointView=submit.result.find(value=>value.components?.length);assert.equal(submit.result[0].flags,MessageFlags.Ephemeral);assert.ok(JSON.stringify(privatePointView.components[0].toJSON()).includes('+10 por integrante'));assert.equal(service.getEvent(g.id).scores[user],0);
 await click(g,owner,privatePointView,'confirm');assert.equal(service.getEvent(g.id).scores[user],10);
 const replay=interaction(g,owner,add.custom_id);replay.isMessageComponent=()=>false;replay.isModalSubmit=()=>true;replay.fields=submit.fields;await gincana.handleGincanaInteraction(replay);assert.match(replay.result.find(value=>value.content)?.content,/já enviado/);assert.equal(service.getEvent(g.id).scores[user],10);
});

test('reenvio do mesmo comando de pontos e cliques concorrentes não duplicam transação',async()=>{
 const g=guild('duplicate-prefix');config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Azul');start(g.id);const event=service.getEvent(g.id);service.updateMember(g.id,event.id,'1','add',user);
 const m=message(g);m.id='same-prefix-message';await gincana.default.execute(m,['pontos','add','1','10']);const first=await justify(g,m.outputs.at(-1));await gincana.default.execute(m,['pontos','add','1','10']);const second=await justify(g,m.outputs.at(-1));
 await Promise.all([click(g,owner,first,'confirm'),click(g,owner,second,'confirm')]);assert.equal(service.getEvent(g.id).scores[user],10);assert.equal(service.getEvent(g.id).transactions.filter(t=>t.id==='message:same-prefix-message').length,1);
});

test('estorno compensa sem apagar histórico e não pode ser aplicado duas vezes',()=>{
 const id='reversal';service.createTeam(id,'Azul');start(id);const event=service.getEvent(id);service.updateMember(id,event.id,'1','add',user);
 const request=pointsV2.previewPoints(service.getEvent(id),'1','bonus',15);pointsV2.applyPoints(id,request,{operationId:'to-reverse',type:'points',actorId:owner});
 pointsV2.reverseTransaction(id,event.id,'to-reverse',{operationId:'reverse-once',actorId:owner});assert.equal(service.getEvent(id).teams[0].bonus,0);
 assert.ok(service.getEvent(id).transactions.some(t=>t.id==='to-reverse'));assert.ok(service.getEvent(id).transactions.some(t=>t.type==='reversal'));
 assert.throws(()=>pointsV2.reverseTransaction(id,event.id,'to-reverse',{operationId:'reverse-again'}),/já foi estornado/);
});

test('formulários, seletores e todas as telas respeitam limites reais com lotação máxima',async()=>{
 const ui=await import('../src/modules/gincana/ui.js');const gid='limits';config.setGincanaConfig(gid,{enabled:true});const eid=eventsV2.createEvent(gid,'*'.repeat(80));
 store.changeEvents(gid,events=>{const e=events[0];e.status='running';
  e.teams=Array.from({length:25},(_,i)=>({id:'team-'+i,number:i+1,name:'*'.repeat(60),leaderId:null,bonus:1e12,members:Array.from({length:50},(_,j)=>String(10000000000000000n+BigInt(i*50+j)))}));
  for(const t of e.teams)for(const id of t.members)e.scores[id]=1e12;
  e.missions=Array.from({length:100},(_,i)=>({id:String(i+1),number:i+1,title:'*'.repeat(80),description:'*'.repeat(400),status:'open',points:1e12,awards:e.teams.map(t=>({teamId:t.id,points:1e12,at:new Date().toISOString()}))}));
 });
 const session={kind:'g2',id:'12345678-1234-1234-1234-123456789012',guildId:gid,ownerId:owner,username:'*'.repeat(32),access:'admin',teamId:'team-0',missionId:'1',guildIcon:'https://cdn.discordapp.com/embed/avatars/0.png'};
 for(const page of ['home','teams','team','ranking','points','history','missions','mission','events','eventhistory','summary','help']){
  const result=ui.buildScreen({...session,page});assert.equal(result.content,undefined);assert.equal(result.embeds,undefined);let count=0,chars=0;
  const visit=node=>{count++;if(node.content)chars+=node.content.length;if(node.custom_id)assert.ok(node.custom_id.length<=100,page);if(node.options)assert.ok(node.options.length<=25,page);if(node.type===1)assert.ok(node.components.length<=5,page);if(node.accessory)visit(node.accessory);for(const child of node.components||[])visit(child)};
  visit(result.components[0].toJSON());assert.ok(count<=40,page+' components '+count);assert.ok(chars<=4000,page+' text '+chars);
 }
 const modal=ui.form(session,'m_test','Teste',[['name','Nome','Exemplo'],['description','Descrição','Descrição',false,true]],'form-token').toJSON();assert.equal(modal.components.length,2);assert.ok(modal.custom_id.length<=100);
});

test('migração de arquivos v1 cria backup antes de gravar e mantém saldos sem inventar histórico',async()=>{
 const fs=await import('node:fs'),{spawnSync}=await import('node:child_process');
 const fixture=mkdtempSync(join(directory,'migration-fixture-'));
 const originalConfig={server:{gincana:{enabled:true,adminUserId:user,activeEventId:'old'}}};
 const originalEvents={server:[{id:'old',name:'Antigo',nextTeamNumber:8,teams:[{id:'fixed',number:7,name:'Azul',leaderId:user,members:[user]}],scores:{[user]:42}}]};
 fs.writeFileSync(join(fixture,'config.json'),JSON.stringify(originalConfig));fs.writeFileSync(join(fixture,'gincanas.json'),JSON.stringify(originalEvents));
 const url=new URL('../src/modules/gincana/startup.js',import.meta.url).href;
 const run=()=>spawnSync(process.execPath,['--input-type=module','-e',`import {initializeData} from '${url}'; initializeData();`],{env:{...process.env,KYOTA_DATA_DIR:fixture},encoding:'utf8'});
 assert.equal(run().status,0);assert.equal(run().status,0);
 const backups=fs.readdirSync(join(fixture,'backups'));assert.equal(backups.length,1);
 assert.deepEqual(JSON.parse(fs.readFileSync(join(fixture,'backups',backups[0],'gincanas.json'),'utf8')),originalEvents);
 const migrated=JSON.parse(fs.readFileSync(join(fixture,'gincanas.json'),'utf8')).server[0];assert.equal(migrated.id,'old');assert.equal(migrated.teams[0].number,7);assert.equal(migrated.scores[user],42);assert.equal(migrated.teams[0].leaderId,user);assert.equal(migrated.teams[0].bonus,0);assert.equal(migrated.status,'running');assert.deepEqual(migrated.transactions,[]);
 assert.deepEqual(JSON.parse(fs.readFileSync(join(fixture,'config.json'),'utf8')).server.gincana.commandChannels,{mode:'all',ids:[]});
});

test('operações concorrentes no único processo não perdem lançamentos e falha em um integrante rejeita tudo',async()=>{
 const id='concurrency';service.createTeam(id,'Azul');start(id);const event=service.getEvent(id);service.updateMember(id,event.id,'1','add',user);service.updateMember(id,event.id,'1','add',other);
 await Promise.all(Array.from({length:20},(_,i)=>Promise.resolve().then(()=>contextV2.operation({operationId:'concurrent-'+i,actorId:owner,type:'points'},()=>service.changePoints(id,event.id,user,'add',1)))));
 assert.equal(service.getEvent(id).scores[user],20);
 store.changeEvents(id,events=>{events[0].scores[user]=1e12});
 const before=service.getEvent(id).scores;assert.throws(()=>service.changePoints(id,event.id,'1','add',1),/limite/);assert.deepEqual(service.getEvent(id).scores,before);
});

test('membro não administra com botões falsificados; canal e mensagem são vinculados à sessão',async()=>{
 const g=guild('forgery');config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Azul');const m=message(g,user);await gincana.default.execute(m,[]);const panel=m.outputs[0];
 const base=getId(panel,'teams').split(':');const forged=interaction(g,user,`${base[0]}:${base[1]}:eventfinish:`);await gincana.handleGincanaInteraction(forged);assert.match(forged.result[0].content,/exclusiva/);
 const wrong=interaction(g,user,getId(panel,'teams'));wrong.channelId='other-channel';wrong.channel={id:'other-channel'};await gincana.handleGincanaInteraction(wrong);assert.match(wrong.result[0].content,/outro canal/);
});

test('correção explícita de prêmio preserva registro único e histórico auditado',()=>{
 const id='mission-correction',eid=eventsV2.createEvent(id,'Evento');service.createTeam(id,'Azul');eventsV2.transitionEvent(id,eid,'iniciar');
 const mid=missionsV2.createMission(id,eid,'Quiz',10);missionsV2.updateMission(id,eid,mid,'abrir');missionsV2.updateMission(id,eid,mid,'premiar','1',{operationId:'first-award',actorId:owner,type:'award'});
 missionsV2.updateMission(id,eid,mid,'corrigir',{teamId:service.getEvent(id).teams[0].id,amount:15},{operationId:'correction',actorId:owner,type:'missioncorrection'});
 let e=service.getEvent(id);assert.equal(e.teams[0].bonus,15);assert.equal(e.missions[0].awards.length,1);assert.equal(e.missions[0].awards[0].corrections[0].before,10);assert.equal(e.missions[0].awards[0].corrections[0].after,15);
 assert.ok(e.transactions.some(tx=>tx.type==='missioncorrection'));assert.throws(()=>missionsV2.updateMission(id,eid,mid,'premiar','1',{operationId:'not-again'}),/já recebeu/);
});

test('redefinir configurações pede confirmação, preserva competição e é restrito aos donos',async()=>{
 const g=guild('reset-config');config.setGincanaConfig(g.id,{enabled:true,adminUserId:user,adminRoleId:role,commandChannels:{mode:'selected',ids:['saved']},publicationChannelId:'publish',auditChannelId:'audit'});
 service.createTeam(g.id,'Azul');start(g.id);const e=service.getEvent(g.id);service.updateMember(g.id,e.id,'1','leader',user);service.changePoints(g.id,e.id,user,'add',10);const before=store.readEvents(g.id);
 const admin=message(g,user);await gincana.default.execute(admin,[]);assert.equal(getId(admin.outputs[0],'resetconfig'),undefined);
 const base=getId(admin.outputs[0],'teams').split(':');const forged=interaction(g,user,`${base[0]}:${base[1]}:resetconfig:`);await gincana.handleGincanaInteraction(forged);assert.match(forged.result[0].content,/Somente/);
 const m=message(g);await gincana.default.execute(m,[]);const panel=m.outputs[0];const confirmation=await click(g,owner,panel,'resetconfig');assert.equal(config.readGincanaConfig(g.id).enabled,true);
 await click(g,owner,confirmation.result[0],'cancelconfirm');assert.equal(config.readGincanaConfig(g.id).adminUserId,user);
 const again=await click(g,owner,panel,'resetconfig');await click(g,owner,again.result[0],'confirm');
 const after=config.readGincanaConfig(g.id);assert.equal(after.enabled,false);assert.equal(after.adminUserId,null);assert.equal(after.adminRoleId,null);assert.equal(after.publicationChannelId,null);assert.equal(after.auditChannelId,null);assert.deepEqual(after.commandChannels,{mode:'all',ids:[]});
 assert.deepEqual(store.readEvents(g.id),before);assert.equal(config.readGincanaConfig('acl-v2').commandChannels.mode,'selected');
});

test('após encerrar, criar evento por modal seleciona nova preparação sem bloquear novas equipes',async()=>{
 const g=guild('after-finish');config.setGincanaConfig(g.id,{enabled:true});const first=eventsV2.createEvent(g.id,'Primeiro');service.createTeam(g.id,'Antiga');eventsV2.transitionEvent(g.id,first,'iniciar');eventsV2.transitionEvent(g.id,first,'finalizar');
 const snapshot=structuredClone(service.getEvent(g.id).history);
 const m=message(g);await gincana.default.execute(m,[]);const home=m.outputs[0];assert.ok(getId(home,'eventcreate'));assert.ok(getId(home,'eventreopen'));assert.match(JSON.stringify(home.components[0].toJSON()),/somente para leitura/);
 const open=interaction(g,owner,getId(home,'eventcreate'));open.showModal=async value=>{open.modal=value.toJSON()};await gincana.handleGincanaInteraction(open);assert.ok(open.modal);
 const submit=interaction(g,owner,open.modal.custom_id);submit.isMessageComponent=()=>false;submit.isModalSubmit=()=>true;submit.fields={getTextInputValue:key=>key==='name'?'Segundo':''};await gincana.handleGincanaInteraction(submit);
 const second=service.getEvent(g.id);assert.notEqual(second.id,first);assert.equal(second.status,'preparation');service.createTeam(g.id,'Nova');assert.equal(service.getEvent(g.id).teams[0].name,'Nova');
 const savedFirst=store.readEvents(g.id).find(e=>e.id===first);assert.equal(savedFirst.status,'finished');assert.deepEqual(savedFirst.history,snapshot);assert.throws(()=>service.createTeam(g.id,'Não alterar',first),/leitura/);
 const pointView=await click(g,owner,home,'points');const json=pointView.result[0].components[0].toJSON();const controls=json.components.flatMap(c=>c.components||[]).filter(c=>c.custom_id?.includes(':pointsadd:'));assert.equal(controls[0].disabled,true);
});

test('painel de evento encerrado tem IDs únicos e respeita limite CV2',async()=>{
 const g=guild('unique-ids');g.iconURL=()=> 'https://cdn.discordapp.com/embed/avatars/0.png';config.setGincanaConfig(g.id,{enabled:true});const eid=eventsV2.createEvent(g.id,'Final');service.createTeam(g.id,'Azul');eventsV2.transitionEvent(g.id,eid,'iniciar');eventsV2.transitionEvent(g.id,eid,'finalizar');
 const m=message(g);await gincana.default.execute(m,[]);const seen=new Set();let count=0;
 const visit=node=>{count++;if(node.custom_id){assert.equal(seen.has(node.custom_id),false,'ID duplicado: '+node.custom_id);seen.add(node.custom_id);}if(node.accessory)visit(node.accessory);for(const child of node.components||[])visit(child)};visit(m.outputs[0].components[0].toJSON());assert.ok(count<=40);assert.ok(getId(m.outputs[0],'selectevent'));assert.ok(menuHas(m.outputs[0],'events'));
});

test('configuração só aplica ao salvar, descarta rascunho e recusa sobrescrever outra sessão',async()=>{
 const g=guild('draft-config'),m=message(g);await settings.default.execute(m,['gincana']);
 const stage=interaction(g,owner,getId(m.outputs[0],'enable'));await settings.handleConfigInteraction(stage);assert.equal(config.readGincanaConfig(g.id).enabled,false);
 const discard=interaction(g,owner,getId(stage.result[0],'discard'));await settings.handleConfigInteraction(discard);assert.equal(config.readGincanaConfig(g.id).enabled,false);
 const stageAgain=interaction(g,owner,getId(discard.result[0],'enable'));await settings.handleConfigInteraction(stageAgain);config.setGincanaConfig(g.id,{enabled:true});
 const conflict=await saveSettings(g,owner,stageAgain.result[0]);assert.match(conflict.result[0].content,/Outra configuração/);
 const draft=await import('../src/modules/gincana/configDraft.js');const session={guildId:g.id};draft.stageConfig(session,{adminUserId:user});
 g.members.fetch=async()=>null;await assert.rejects(draft.commitConfig(session,interaction(g,owner,'unused')),/não está mais/);assert.equal(config.readGincanaConfig(g.id).adminUserId,null);
});

test('JSON UTF-8 com BOM é legível sem alterar o arquivo original',async()=>{
 const fs=await import('node:fs'),{jsonStore}=await import('../src/services/jsonStore.js');const file=join(directory,'bom.json'),raw='\uFEFF'+JSON.stringify({server:{value:42}});fs.writeFileSync(file,raw);assert.deepEqual(jsonStore('bom.json').read('server',{}),{value:42});assert.equal(fs.readFileSync(file,'utf8'),raw);
});

test('publicação pode repetir após falha e não duplica após sucesso',async()=>{
 const {notify}=await import('../src/modules/gincana/auditService.js');const g=guild('audit-retry');config.setGincanaConfig(g.id,{auditChannelId:'audit'});let fail=true,sends=0;
 g.channels={fetch:async()=>({isTextBased:()=>true,send:async()=>{if(fail)throw Error('sem permissão');sends++}})};
 assert.match(await notify(g,'Teste',{operationId:'retry'}),/não consegui/);fail=false;assert.equal(await notify(g,'Teste',{operationId:'retry'}),null);await notify(g,'Teste',{operationId:'retry'});assert.equal(sends,1);
});

test('comando de integrante recusa gravar no evento antigo após troca durante consulta',async()=>{
 const g=guild('stale-prefix');config.setGincanaConfig(g.id,{enabled:true});const first=eventsV2.createEvent(g.id,'Primeiro');service.createTeam(g.id,'Azul');const second=eventsV2.createEvent(g.id,'Segundo');service.createTeam(g.id,'Vermelha');service.activateEvent(g.id,first);
 g.members.fetch=async value=>{service.activateEvent(g.id,second);return {id:typeof value==='string'?value:value.user,user:{bot:false},roles:{cache:new Set()}}};
 const m=message(g);await gincana.default.execute(m,['equipe','1','adicionar',user]);assert.match(m.outputs[0].content,/evento corrente mudou/);assert.deepEqual(store.readEvents(g.id).find(e=>e.id===first).teams[0].members,[]);assert.deepEqual(service.getEvent(g.id).teams[0].members,[]);
});

test('ações simultâneas no mesmo painel são recusadas sem trocar a confirmação',async()=>{
 const g=guild('same-session');config.setGincanaConfig(g.id,{enabled:true,adminRoleId:role});g.roles.add(role);service.createTeam(g.id,'Azul');
 const m=message(g,user);await gincana.default.execute(m,[]);const panel=m.outputs[0];let releaseFetch;const original=g.members.fetch;
 g.members.fetch=()=>new Promise(resolve=>{releaseFetch=()=>resolve({user:{bot:false},roles:{cache:g.roles}})});
 const first=interaction(g,user,getId(panel,'navigate'),['points']);const running=gincana.handleGincanaInteraction(first);await new Promise(resolve=>setImmediate(resolve));
 const second=interaction(g,user,getId(panel,'teams'));await gincana.handleGincanaInteraction(second);assert.match(second.result[0].content,/processando/);
 g.members.fetch=original;releaseFetch();await running;assert.equal(first.result[0].components[0].toJSON().type,17);
});

test('seletor de membro tem token próprio e não pode ser reaproveitado após voltar',async()=>{
 const g=guild('selector-token');config.setGincanaConfig(g.id,{enabled:true});service.createTeam(g.id,'Azul');const m=message(g);await gincana.default.execute(m,['equipe','1']);const add=await click(g,owner,m.outputs[0],'add');const old=getId(add.result[0],'userselect');assert.ok(old.split(':')[3]);await click(g,owner,add.result[0],'backteam');
 const stale=interaction(g,owner,old,[user]);await gincana.handleGincanaInteraction(stale);assert.match(stale.result[0].content,/Seleção expirada/);assert.deepEqual(service.getEvent(g.id).teams[0].members,[]);
});

test('editar evento e missão preenche valores atuais no formulário',async()=>{
 const g=guild('prefill');config.setGincanaConfig(g.id,{enabled:true});const eid=eventsV2.createEvent(g.id,'Nome existente','Descrição existente');const mid=missionsV2.createMission(g.id,eid,'Missão existente',10,'Descrição da missão',2);
 const open=async(view,action)=>{const i=interaction(g,owner,getId(view,action));i.showModal=async modal=>{i.modal=modal.toJSON()};await gincana.handleGincanaInteraction(i);return Object.fromEntries(i.modal.components.map(label=>[label.component.custom_id,label.component.value]));};
 const m=message(g);await gincana.default.execute(m,['evento','listar']);const values=await open(m.outputs[0],'eventedit');assert.equal(values.name,'Nome existente');assert.equal(values.description,'Descrição existente');
 const n=message(g);await gincana.default.execute(n,['missao','ver',mid]);const missionValues=await open(n.outputs[0],'missionedit');assert.equal(missionValues.title,'Missão existente');assert.equal(missionValues.description,'Descrição da missão');assert.equal(missionValues.points,'10');assert.equal(missionValues.limit,'2');
});

test('datas ambíguas, sem fuso e dias inexistentes são recusados',async()=>{
 const {validateMissionWindow}=await import('../src/modules/gincana/dateValidation.js');
 for(const date of ['11/12/2026','2026-11-11T20:00:00','2026-02-31T20:00:00Z','2026-11-11T25:00:00Z'])assert.throws(()=>validateMissionWindow(date,null));
 assert.doesNotThrow(()=>validateMissionWindow('2026-11-11T20:00:00-03:00','2026-11-12T00:00:00Z'));assert.throws(()=>validateMissionWindow('2026-11-12T00:00:00Z','2026-11-11T20:00:00Z'),/posterior/);
});

test('histórico sem evento dá erro legível e menções incompletas não viram IDs',()=>{
 assert.throws(()=>pointsV2.history(null,'1'),/Nenhum evento/);assert.equal(service.parseUserId(`<@${user}`),null);assert.equal(service.parseUserId(`${user}>`),null);assert.equal(service.parseUserId(`<@!${user}>`),user);
});

test('matriz das telas em todos os estados mantém IDs únicos e limites de componentes',async()=>{
 const {buildScreen}=await import('../src/modules/gincana/ui.js');const {buildConfigPanel}=await import('../src/commands/utilitys/config.js');
 const g=guild('screen-matrix');g.iconURL=()=> 'https://cdn.discordapp.com/embed/avatars/0.png';config.setGincanaConfig(g.id,{enabled:true});const eid=eventsV2.createEvent(g.id,'Evento');service.createTeam(g.id,'Azul');service.updateMember(g.id,eid,'1','leader',user);service.updateMember(g.id,eid,'1','add',other);const mid=missionsV2.createMission(g.id,eid,'Missão',10);
 const inspect=(view,label)=>{let count=0,chars=0;const ids=new Set();const visit=node=>{count++;if(node.content)chars+=node.content.length;if(node.custom_id){assert.ok(!ids.has(node.custom_id),label+' ID repetido');ids.add(node.custom_id);assert.ok(node.custom_id.length<=100)}if(node.type===1)assert.ok(node.components.length<=5);if(node.options)assert.ok(node.options.length<=25);if(node.accessory)visit(node.accessory);for(const child of node.components||[])visit(child)};for(const c of view.components)visit(c.toJSON());assert.ok(count<=40,label+' componentes');assert.ok(chars<=4000,label+' texto');assert.equal(view.content,undefined);assert.equal(view.embeds,undefined)};
 for(const status of ['preparation','running','paused','finished','archived']){
  store.changeEvents(g.id,events=>{events[0].status=status});const event=service.getEvent(g.id);
  for(const access of ['admin','leader','member'])for(const page of ['home','teams','team','ranking','points','history','missions','mission','events','eventhistory','summary','help','confirm']){
   const s={kind:'g2',id:'test-session',guildId:g.id,guild:g,ownerId:access==='admin'?owner:access==='leader'?user:other,access,page,teamId:event.teams[0].id,missionId:mid,pending:{id:'confirmation',kind:'points',summary:'Confirmar?'}};inspect(buildScreen(s),`${status}/${access}/${page}`);
  }
 }
 for(const section of [null,'gincana','admins','channels','addchannels','removechannels','restrictconfirm','publications'])inspect(buildConfigPanel({kind:'config',id:'config-session',guildId:g.id,ownerId:owner,section,configPatch:{commandChannels:{mode:'selected',ids:Array.from({length:30},(_,i)=>String(100000000000000000n+BigInt(i)))}},configNotice:'Alterações pendentes.'}),String(section));
});

test('missão estornada deixa de exibir prêmio ativo na tela',async()=>{
 const g=guild('award-ui');config.setGincanaConfig(g.id,{enabled:true});const eid=eventsV2.createEvent(g.id,'Evento');service.createTeam(g.id,'Azul');eventsV2.transitionEvent(g.id,eid,'iniciar');const mid=missionsV2.createMission(g.id,eid,'Quiz',10);missionsV2.updateMission(g.id,eid,mid,'abrir');missionsV2.updateMission(g.id,eid,mid,'premiar','1',{type:'award',operationId:'award-ui-tx',actorId:owner});pointsV2.reverseTransaction(g.id,eid,'award-ui-tx',{operationId:'award-ui-reverse',actorId:owner});
 const {buildScreen}=await import('../src/modules/gincana/ui.js');const result=buildScreen({kind:'g2',id:'award',guildId:g.id,ownerId:owner,access:'admin',page:'mission',missionId:mid});assert.match(JSON.stringify(result.components[0].toJSON()),/prêmio estornado/);assert.equal(service.getEvent(g.id).teams[0].bonus,0);
});

test('falha de auditoria avisa uma vez por confirmação sem repetir pontuação',async()=>{
 const g=guild('audit-warning-once');config.setGincanaConfig(g.id,{enabled:true,auditChannelId:'audit'});service.createTeam(g.id,'Azul');start(g.id);const e=service.getEvent(g.id);service.updateMember(g.id,e.id,'1','add',user);let attempts=0;
 g.channels={fetch:async()=>({isTextBased:()=>true,send:async()=>{attempts++;throw Error('sem permissão')}})};
 const m=message(g);await gincana.default.execute(m,['pontos','add','1','10']);const privatePointView=await justify(g,m.outputs[0]);const confirmed=await click(g,owner,privatePointView,'confirm');assert.equal(attempts,1);assert.equal(confirmed.result.filter(value=>value.content?.includes('não consegui publicar')).length,1);assert.equal(service.getEvent(g.id).scores[user],10);
});
