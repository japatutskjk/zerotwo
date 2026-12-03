import {jsonStore} from '../../services/jsonStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {getEvent} from '../../services/gincanaService.js';

const store = jsonStore('config.json');
export const leaderRoleId=gid=>store.read(gid,{}).functionRoles?.leader?.id;
const running = new Map();
const names = {leader:'Líder', vice:'Vice-líder', presenter:'Apresentador'};

async function reconcile(guild) {
  const config = readGincanaConfig(guild.id);
  if (!config.enabled) return;
  const event = getEvent(guild.id);
  const teams = event?.teams || [];
  const desired = {
    leader: teams.map(team => team.leaderId),
    vice: teams.map(team => team.viceId),
    presenter: config.presenterIds || [],
  };
  for (const [kind, users] of Object.entries(desired)) {
    const wanted = new Set(users.filter(Boolean));
    const binding = store.read(guild.id, {}).functionRoles?.[kind] || {id:null, members:[]};
    function save() {
      store.change(guild.id, {}, data => {
        data.functionRoles ??= {};
        data.functionRoles[kind] = binding;
      });
    }
    if (!wanted.size && !binding.members.length) continue;
    let role = binding.id && guild.roles.cache.get(binding.id);
    if (!role && binding.id) {
      try { role = await guild.roles.fetch(binding.id); }
      catch (error) { if (Number(error.code) !== 10011) throw error; }
    }
    if (!role && wanted.size) {
      role = await guild.roles.create({name:names[kind], permissions:[], mentionable:false, reason:'Função da gincana Zero Two'});
      binding.id = role.id;
      binding.members = [];
      save();
    }
    for (const id of new Set([...binding.members, ...wanted])) {
      const assigned = binding.members.includes(id);
      if (assigned === wanted.has(id)) continue;
      let member;
      try { member = await guild.members.fetch(id); }
      catch (error) { if (Number(error.code) !== 10007) throw error; }
      if (member && role) {
        if (wanted.has(id)) await member.roles.add(role.id);
        else await member.roles.remove(role.id);
      }
      if (wanted.has(id) && !member) continue;
      binding.members = binding.members.filter(previous => previous !== id);
      if (wanted.has(id)) binding.members.push(id);
      save();
    }
  }
}

export function syncFunctionRoles(guild) {
  const prior = running.get(guild.id) || Promise.resolve();
  const work = prior.catch(() => {}).then(() => reconcile(guild));
  running.set(guild.id, work);
  return work.finally(() => { if (running.get(guild.id) === work) running.delete(guild.id); });
}
