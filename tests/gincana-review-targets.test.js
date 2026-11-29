import assert from 'node:assert/strict';
import {test} from 'node:test';
import {findTeam, validateMember} from '../src/services/gincanaService.js';

test('Alvo ambíguo exige o número explícito antes de alterar uma equipe', () => {
  const event = {teams: [{id:'a', number:1, name:'Azul'}, {id:'b', number:2, name:'1'}]};
  assert.throws(() => findTeam(event, '1'), /#1 ou #2/);
  assert.equal(findTeam(event, '#1').id, 'a');
  assert.equal(findTeam(event, '#2').id, 'b');
});

test('Falha de permissão ao consultar membro mantém o erro original', async () => {
  const denied = Object.assign(new Error('Missing Permissions'), {code:50013});
  const guild = {members:{fetch:async () => {throw denied;}}};
  await assert.rejects(validateMember(guild, '123456789012345678'), error => error === denied);
});
