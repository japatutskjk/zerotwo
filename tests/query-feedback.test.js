import assert from 'node:assert/strict';
import {test} from 'node:test';
import {isDataQuery,withQueryFeedback} from '../src/services/queryFeedback.js';
import {MessageFlags} from 'discord.js';

test('consulta começa antes do aviso voltar e converte a mesma mensagem em painel',async()=>{
 const pending=Promise.withResolvers(),calls=[];
 const channel={send:body=>{calls.push(body);return pending.promise;}};
 const payload={flags:MessageFlags.IsComponentsV2,components:[]};
 const work=withQueryFeedback({channel},async source=>{
  calls.push('consulta');return source.channel.send(payload);
 });
 assert.equal(calls[1],'consulta');
 pending.resolve({edit:async body=>calls.push(body)});
 await work;
 assert.equal(calls.length,3);
 assert.deepEqual(calls[2],{...payload,content:null});
 assert.ok(isDataQuery({name:'gincana',args:['ranking']}));
 assert.equal(isDataQuery({name:'gincana',args:['ranking','publicar']}),false);
});
