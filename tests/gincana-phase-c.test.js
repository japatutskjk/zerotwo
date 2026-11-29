import {findPanelAction,findPanelControl} from './helpers/panelActions.js';
import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import { PermissionFlagsBits as P, ChannelType, PermissionsBitField } from 'discord.js';
import {mockGuild} from './helpers/discordTeams.js';
const base=process.env.KYOTA_TEST_ROOT||os.tmpdir(),dir=fs.mkdtempSync(path.join(base,'kyota-phase-c-'));process.env.KYOTA_DATA_DIR=dir;
const config=await import('../src/services/guildConfig.js'),legacy=await import('../src/services/gincanaService.js'),teams=await import('../src/modules/gincana/teamService.js'),store=await import('../src/services/gincanaStore.js'),provision=await import('../src/modules/gincana/provisioningService.js'),{operation}=await import('../src/modules/gincana/operationContext.js'),{processOutbox,recoverOutbox}=await import('../src/modules/gincana/outboxService.js');
after(()=>{const target=fs.realpathSync(dir);assert.equal(path.dirname(target),fs.realpathSync(base));assert.ok(path.basename(target).startsWith('kyota-phase-c-'));fs.rmSync(target,{recursive:true});});
let op=0;
const act=fn=>operation({operationId:'msg:c-'+(++op),actorId:'staff',type:'team-test'},fn);
// Caracterização do fluxo histórico: o reset e novas guildas usam a versão 1.
function setup(){const g=mockGuild();config.setGincanaConfig(g.id,{enabled:true,gincanaFlowVersion:0});return g;}
function addTeam(g,name='Rubro'){act(()=>teams.createTeam(g.id,name));return legacy.getEvent(g.id).teams.at(-1);}
const event=g=>legacy.getEvent(g.id),team=(g,id)=>[...event(g).teams,...event(g).deletedTeams].find(t=>t.id===id);
let clock=Date.now()+1e8;
async function run(g){await processOutbox(g.id,{team_sync:item=>provision.provisionTeam(g,item)},{now:clock+=1e6,limit:100});}

test('C/criação automática reserva IDs e cria um cargo/canal privado; replay não duplica',async()=>{
 const g=setup(),t=addTeam(g);assert.equal(t.provisionStatus,'pending');assert.equal(event(g).outbox.filter(e=>e.type==='team_sync').length,1);
 await run(g);const saved=team(g,t.id),ch=await g.channels.fetch(saved.textChannelId),r=await g.roles.fetch(saved.roleId);
 assert.equal(saved.provisionStatus,'ready');assert.equal(r.permissions.bitfield,0n);assert.equal(ch.type,ChannelType.GuildText);
 assert.ok(ch.permissionOverwrites.cache.get(g.id).deny.has(P.ViewChannel));assert.ok(ch.permissionOverwrites.cache.get(r.id).allow.has([P.ViewChannel,P.ReadMessageHistory,P.SendMessages,P.AttachFiles]));
 await run(g);assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);assert.equal(g.ops.filter(x=>x[0]==='channel.create').length,1);
});
test('C/categoria salva e staff explícita; outro clã não recebe visão',async()=>{
 const g=setup(),category=g.makeChannel(),staff=g.roles.cache.get(g.me.roles.cache.last().id);config.setGincanaConfig(g.id,{teamProvisioning:{enabled:true,categoryId:category.id,staffRoleIds:[staff.id]}});
 const a=addTeam(g),b=addTeam(g,'Azul');await run(g);const ta=team(g,a.id),tb=team(g,b.id),ch=await g.channels.fetch(ta.textChannelId),outsider=g.makeMember();outsider.roles.cache.set(tb.roleId,await g.roles.fetch(tb.roleId));
 assert.equal(ch.parentId,category.id);assert.equal(ch.permissionsFor(outsider).has(P.ViewChannel),false);assert.equal(ch.permissionsFor(g.me).has([P.ViewChannel,P.SendMessages]),true);assert.equal(ch.permissionsFor(g.members.cache.get(g.ownerId)).has(P.ViewChannel),true);
});
test('C/adicionar, remover e sair sincronizam cargos e preservam saldo',async()=>{
 const g=setup(),t=addTeam(g),m=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,t.id,'add',m.id));await run(g);let saved=team(g,t.id),ch=await g.channels.fetch(saved.textChannelId);
 assert.ok(m.roles.cache.has(saved.roleId));assert.ok(ch.permissionsFor(m).has([P.ViewChannel,P.SendMessages,P.ReadMessageHistory]));
 store.changeEvents(g.id,es=>{es[0].scores[m.id]=-25});act(()=>teams.leaveTeam(g.id,event(g).id,t.id,m.id));await run(g);
 assert.equal(m.roles.cache.has(saved.roleId),false);assert.equal(ch.permissionsFor(m).has(P.ViewChannel),false);assert.equal(event(g).scores[m.id],-25);assert.throws(()=>teams.leaveTeam(g.id,event(g).id,t.id,m.id),/não pertence/);
});
test('C/transferência revoga origem antes do destino e não move bônus',async()=>{
 const g=setup(),a=addTeam(g),b=addTeam(g,'Azul'),m=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,a.id,'add',m.id));await run(g);
 store.changeEvents(g.id,es=>{es[0].scores[m.id]=80;es[0].teams[0].bonus=10});g.ops.length=0;
 act(()=>teams.transferMember(g.id,event(g).id,a.id,m.id,b.id));await run(g);const ta=team(g,a.id),tb=team(g,b.id);
 assert.equal(event(g).scores[m.id],80);assert.equal(ta.bonus,10);assert.ok(!m.roles.cache.has(ta.roleId)&&m.roles.cache.has(tb.roleId));assert.equal(legacy.teamPoints(event(g),tb),80);
 assert.ok(g.ops.findIndex(x=>x[0]==='remove'&&x[2]===ta.roleId)<g.ops.findIndex(x=>x[0]==='add'&&x[2]===tb.roleId));
});
test('C/falha ao revogar impede acesso ao destino e deixa reparação recuperável',async()=>{
 const g=setup(),a=addTeam(g),b=addTeam(g,'Azul'),m=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,a.id,'add',m.id));await run(g);
 g.fail.remove=true;act(()=>teams.transferMember(g.id,event(g).id,a.id,m.id,b.id));await run(g);assert.equal(m.roles.cache.has(team(g,b.id).roleId),false);assert.equal(team(g,b.id).provisionStatus,'error');
 g.fail.remove=false;act(()=>teams.requestRepair(g.id,event(g).id,a.id));act(()=>teams.requestRepair(g.id,event(g).id,b.id));await run(g);assert.ok(m.roles.cache.has(team(g,b.id).roleId));
});
test('C/resposta perdida de cargo reconcilia por auditoria e não por nome',async()=>{
 const g=setup(),t=addTeam(g);g.fail.roleLost=true;await run(g);assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);recoverOutbox(g.id);await run(g);assert.equal(team(g,t.id).provisionStatus,'ready');assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);
});
test('C/resposta perdida de canal e reinício recuperam mesmo canal',async()=>{
 const g=setup(),t=addTeam(g);g.fail.channelLost=true;await run(g);recoverOutbox(g.id);await run(g);assert.equal(team(g,t.id).provisionStatus,'ready');assert.equal(g.ops.filter(x=>x[0]==='channel.create').length,1);
});
test('C/criação incerta sem auditoria exige reparação sem duplicar',async()=>{
 const g=setup(),t=addTeam(g);g.fail.roleLost=true;g.fail.audit=true;await run(g);await run(g);assert.equal(team(g,t.id).provisionStatus,'repair_required');assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);
 g.fail.audit=false;act(()=>teams.requestRepair(g.id,event(g).id,t.id));await run(g);assert.equal(team(g,t.id).provisionStatus,'ready');assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);
});
test('C/403, hierarquia e 429 não anunciam sucesso nem duplicam recursos',async()=>{
 const g=setup(),t=addTeam(g);g.fail.role403=true;await run(g);assert.equal(team(g,t.id).provisionStatus,'error');assert.equal(g.roles.cache.size,2);
 g.fail.role403=false;g.fail.channel429=true;act(()=>teams.requestRepair(g.id,event(g).id,t.id));await run(g);assert.ok(team(g,t.id).roleId);assert.equal(team(g,t.id).provisionStatus,'error');
 g.fail.channel429=false;act(()=>teams.requestRepair(g.id,event(g).id,t.id));await run(g);const r=await g.roles.fetch(team(g,t.id).roleId);r.position=200;const report=await provision.diagnoseTeam(g,event(g).id,t.id);assert.ok(report.issues.some(x=>x.includes('hierarquia')));
});
test('C/mudança manual de cargo: sincronizar só consulta; outro ingresso não reverte',async()=>{
 const g=setup(),t=addTeam(g),a=g.makeMember(),b=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,t.id,'add',a.id));await run(g);a.roles.cache.delete(team(g,t.id).roleId);g.ops.length=0;
 const report=await provision.diagnoseTeam(g,event(g).id,t.id);assert.ok(report.issues.includes('Vínculo de cargo divergente.'));assert.equal(g.ops.length,0);
 act(()=>teams.updateMember(g.id,event(g).id,t.id,'add',b.id));await run(g);assert.equal(a.roles.cache.has(team(g,t.id).roleId),false);assert.equal(team(g,t.id).provisionStatus,'repair_required');
 act(()=>teams.requestRepair(g.id,event(g).id,t.id));await run(g);assert.ok(a.roles.cache.has(team(g,t.id).roleId));assert.ok(b.roles.cache.has(team(g,t.id).roleId));
});
test('C/recurso apagado não é recriado por diagnóstico; Reparar cria somente o ausente',async()=>{
 const g=setup(),t=addTeam(g);await run(g);const saved=team(g,t.id);g.channels.cache.delete(saved.textChannelId);const report=await provision.diagnoseTeam(g,event(g).id,t.id);assert.ok(report.issues.includes('Canal ausente.'));assert.equal(g.ops.filter(x=>x[0]==='channel.create').length,1);
 act(()=>teams.requestRepair(g.id,event(g).id,t.id));await run(g);assert.notEqual(team(g,t.id).textChannelId,saved.textChannelId);assert.equal(team(g,t.id).roleId,saved.roleId);assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);
});
test('C/soft-delete preserva recursos e mensagens; restauração vazia reutiliza IDs',async()=>{
 const g=setup(),t=addTeam(g),m=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,t.id,'add',m.id));await run(g);const before=team(g,t.id),ch=await g.channels.fetch(before.textChannelId);ch.messages=['preservada'];
 act(()=>teams.deleteTeam(g.id,event(g).id,t.id));await run(g);assert.equal(team(g,t.id).provisionStatus,'archived');assert.ok(!m.roles.cache.has(before.roleId));assert.equal(ch.permissionsFor(m).has(P.ViewChannel),false);assert.deepEqual(ch.messages,['preservada']);
 act(()=>teams.restoreTeam(g.id,event(g).id,t.id));await run(g);const restored=team(g,t.id);assert.equal(restored.number,before.number);assert.equal(restored.roleId,before.roleId);assert.equal(restored.textChannelId,before.textChannelId);assert.deepEqual(restored.members,[]);assert.equal(restored.provisionStatus,'ready');
});
test('C/equipes legadas não provisionam no boot/consulta; Reparar é explícito',async()=>{
 const g=setup();legacy.createTeam(g.id,'Legada');await run(g);assert.equal(g.ops.length,0);const t=event(g).teams[0];await provision.diagnoseTeam(g,event(g).id,t.id);assert.equal(g.ops.length,0);act(()=>teams.requestRepair(g.id,event(g).id,t.id));await run(g);assert.equal(team(g,t.id).provisionStatus,'ready');
});
test('C/duas inclusões pendentes acumulam intenção sem tratar a primeira como drift',async()=>{
 const g=setup(),t=addTeam(g),a=g.makeMember(),b=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,t.id,'add',a.id));act(()=>teams.updateMember(g.id,event(g).id,t.id,'add',b.id));await run(g);assert.equal(team(g,t.id).provisionStatus,'ready');assert.ok(a.roles.cache.has(team(g,t.id).roleId)&&b.roles.cache.has(team(g,t.id).roleId));
});
test('C/edição mantém IDs e sincroniza nome/cor somente por intenção explícita',async()=>{
 const g=setup(),t=addTeam(g);await run(g);const before=team(g,t.id);act(()=>teams.editTeam(g.id,event(g).id,t.id,{name:'Clã Verde',color:'#00ff00',description:'Teste'}));await run(g);const saved=team(g,t.id);assert.equal(saved.roleId,before.roleId);assert.equal(saved.textChannelId,before.textChannelId);assert.match((await g.roles.fetch(saved.roleId)).name,/Verde/);assert.match((await g.channels.fetch(saved.textChannelId)).name,/verde/);
});
test('C/saída do servidor limpa liderança e vínculo, preserva pontos; retorno não concede acesso',async()=>{
 const g=setup(),t=addTeam(g),m=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,t.id,'leader',m.id));await run(g);store.changeEvents(g.id,es=>{es[0].scores[m.id]=12});g.removeMember(m.id);teams.memberDeparted(g.id,m.id);await run(g);assert.equal(team(g,t.id).leaderId,null);assert.equal(event(g).scores[m.id],12);const returned=g.makeMember(m.id);await run(g);assert.equal(returned.roles.cache.has(team(g,t.id).roleId),false);
});
test('C/listeners detectam exclusão sem reconstrução e intent privilegiado é opt-in',async()=>{
 const g=setup(),t=addTeam(g);await run(g);provision.installTeamListeners(g.client);const r=await g.roles.fetch(team(g,t.id).roleId);g.client.emit('roleDelete',r);await new Promise(resolve=>setImmediate(resolve));assert.equal(team(g,t.id).provisionStatus,'repair_required');assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);
 const {memberIntents}=await import('../src/modules/gincana/memberIntents.js');const old=process.env.KYOTA_GUILD_MEMBERS_INTENT;delete process.env.KYOTA_GUILD_MEMBERS_INTENT;assert.deepEqual(memberIntents(),[]);process.env.KYOTA_GUILD_MEMBERS_INTENT='true';assert.equal(memberIntents().length,1);if(old===undefined)delete process.env.KYOTA_GUILD_MEMBERS_INTENT;else process.env.KYOTA_GUILD_MEMBERS_INTENT=old;
});

const commands=await import('../src/modules/gincana/commands.js'),router=await import('../src/modules/gincana/interactionRouter.js'),settings=await import('../src/commands/utilitys/config.js');
function message(g,id=g.ownerId){const outputs=[];return {id:String(++op),guild:g,guildId:g.id,author:{id,username:'Teste'},channelId:'commands',channel:{id:'commands',send:async p=>{outputs.push(p);return{edit:async()=>{}}}},outputs,reply:async p=>{outputs.push(p)}};}
function idFor(view,action){return findPanelAction(view,action);}
function interaction(g,customId,values=[],userId=g.ownerId){const result=[];const i={id:String(++op),guild:g,guildId:g.id,user:{id:userId},customId,values,channelId:'commands',channel:{id:'commands'},result,isMessageComponent:()=>true,isModalSubmit:()=>false,deferUpdate:async()=>{i.deferred=true},update:async p=>{i.replied=true;result.push(p)},reply:async p=>{i.replied=true;result.push(p)},editReply:async p=>{result.push(p)},followUp:async p=>{result.push(p)},showModal:async p=>{result.push(p)}};return i;}
async function click(g,view,action,values=[],userId=g.ownerId){const id=idFor(view,action);assert.ok(id,action);const i=interaction(g,id,values,userId);await router.handleInteraction(i);return i;}
test('C/prefixo criar entrega recursos e reenvio da mesma mensagem não duplica',async()=>{
 const g=setup(),m=message(g);await commands.executeCommand(m,['criar','Rubro']);assert.match(m.outputs[0].content,/Cargo e canal confirmados/);await commands.executeCommand(m,['criar','Rubro']);assert.equal(event(g).teams.length,1);assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);
});
test('C/prefixo com falta de permissão informa pendência, sem sucesso falso de recursos',async()=>{
 const g=setup(),m=message(g);g.me.permissions=new PermissionsBitField();await commands.executeCommand(m,['criar','Rubro']);assert.match(m.outputs[0].content,/Recursos: ⚠️ Tentar novamente/);assert.doesNotMatch(m.outputs[0].content,/Cargo e canal confirmados/);
});
test('C/painel reparar só altera recursos após confirmação e revalida autor/admin',async()=>{
 const g=setup(),t=addTeam(g);await run(g);const saved=team(g,t.id);g.channels.cache.delete(saved.textChannelId);
 const m=message(g);await commands.executeCommand(m,['equipe','1']);let i=await click(g,m.outputs[0],'teamrepair');const confirmView=i.result[0],before=g.ops.length;
 const outsider=g.makeMember();const denied=await click(g,confirmView,'confirm',[],outsider.id);assert.match(denied.result[0].content,/Somente quem abriu/);assert.equal(g.ops.length,before);
 i=await click(g,confirmView,'confirm');assert.equal(team(g,t.id).provisionStatus,'ready');assert.notEqual(team(g,t.id).textChannelId,saved.textChannelId);
});
test('C/painel sincronizar é leitura e confirmação obsoleta não repara outra revisão',async()=>{
 const g=setup(),t=addTeam(g);await run(g);const m=message(g);await commands.executeCommand(m,['equipe','1']);let i=await click(g,m.outputs[0],'teamsync');const before=g.ops.length;i=await click(g,i.result[0],'teamrepair');
 act(()=>teams.updateMember(g.id,event(g).id,t.id,'add',g.makeMember().id));const refused=await click(g,i.result[0],'confirm');assert.match(refused.result[0].content,/equipe mudou/);assert.equal(g.ops.length,before);
});
test('C/transferência pelo prefixo exige confirmação e conserva gramática de nomes',async()=>{
 const g=setup(),a=addTeam(g,'Clã Rubro'),b=addTeam(g,'Clã Azul'),m=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,a.id,'add',m.id));await run(g);
 const request=message(g);await commands.executeCommand(request,['equipe','"Clã Rubro"','transferir',m.id,'"Clã Azul"']);assert.ok(team(g,a.id).members.includes(m.id));const confirmed=await click(g,request.outputs[0],'confirm');assert.ok(confirmed.result.length);assert.ok(team(g,b.id).members.includes(m.id));assert.ok(m.roles.cache.has(team(g,b.id).roleId));
});
test('C/configuração de categoria/staff é rascunho, salva só por dono e respeita limite',async()=>{
 const g=setup(),category=g.makeChannel(),m=message(g);await settings.default.execute(m,['gincana']);let i=interaction(g,idFor(m.outputs[0],'teamresources'));await settings.handleConfigInteraction(i);
 const select=idFor(i.result[0],'teamcategory'),selection=interaction(g,select,[category.id]);await settings.handleConfigInteraction(selection);assert.equal(config.readGincanaConfig(g.id).teamProvisioning.categoryId,null);
 const outsider=g.makeMember(),forbidden=interaction(g,idFor(selection.result[0],'save'),[],outsider.id);await settings.handleConfigInteraction(forbidden);assert.match(forbidden.result[0].content,/Somente quem abriu/);
 const save=interaction(g,idFor(selection.result[0],'save'));await settings.handleConfigInteraction(save);assert.equal(config.readGincanaConfig(g.id).teamProvisioning.categoryId,category.id);
 const t=addTeam(g);config.setGincanaConfig(g.id,{maxMembersPerTeam:1});act(()=>teams.updateMember(g.id,event(g).id,t.id,'add',outsider.id));assert.throws(()=>teams.updateMember(g.id,event(g).id,t.id,'add',g.makeMember().id),/limite configurado/);
});
test('C/painel transferência visual escolhe pessoa/destino antes da confirmação',async()=>{
 const g=setup(),a=addTeam(g),b=addTeam(g,'Azul'),m=g.makeMember();await run(g);act(()=>teams.updateMember(g.id,event(g).id,a.id,'add',m.id));await run(g);const request=message(g);await commands.executeCommand(request,['equipe','1']);let i=await click(g,request.outputs[0],'transfer');i=await click(g,i.result[0],'userselect',[m.id]);i=await click(g,i.result[0],'transferdest',[b.id]);assert.ok(team(g,a.id).members.includes(m.id));await click(g,i.result[0],'confirm');assert.ok(team(g,b.id).members.includes(m.id));
});
test('C/integridade recusa recurso compartilhado e preserva número fixo',async()=>{
 const g=setup(),a=addTeam(g),b=addTeam(g,'Azul');await run(g);assert.throws(()=>store.changeEvents(g.id,es=>{es[0].teams[1].roleId=es[0].teams[0].roleId}),/duas equipes/);assert.throws(()=>store.changeEvents(g.id,es=>{es[0].teams[0].number=100}),/números fixos/);
});
test('C/arquivar após resposta perdida reconcilia cargo sem criar canal novo',async()=>{
 const g=setup(),t=addTeam(g);g.fail.roleLost=true;await run(g);act(()=>teams.deleteTeam(g.id,event(g).id,t.id));await run(g);assert.equal(team(g,t.id).provisionStatus,'archived');assert.ok(team(g,t.id).roleId);assert.equal(g.ops.filter(x=>x[0]==='role.create').length,1);assert.equal(g.ops.filter(x=>x[0]==='channel.create').length,0);
});
test('C/leitura de legado sem número ainda migra sem violar imutabilidade futura',()=>{
 const file=path.join(dir,'gincanas.json'),data=JSON.parse(fs.readFileSync(file,'utf8'));data['legacy-without-number']=[{id:'old-event',teams:[{id:'old-team',name:'Antiga',members:[]}],scores:{}}];fs.writeFileSync(file,JSON.stringify(data));const migrated=store.readEvents('legacy-without-number')[0];assert.equal(migrated.teams[0].id,'old-team');assert.ok(Number.isSafeInteger(migrated.teams[0].number));assert.equal(migrated.outbox.length,0);
});
test('C/guardas de confirmação preservam redefinição em servidor sem evento',async()=>{
 const g=setup(),s={guildId:g.id,page:'home'};const {pending}=await import('../src/modules/gincana/session.js'),{executeConfirmation}=await import('../src/modules/gincana/confirmations.js');pending(s,{kind:'resetconfig'});executeConfirmation(s,g,g.ownerId);assert.equal(config.readGincanaConfig(g.id).enabled,false);assert.equal(event(g),null);
});
