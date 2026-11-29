import {emoji,commandEmoji,controlEmoji} from '../../services/emojis.js';
import {effectivePreview,isBotOwner} from '../../services/permissionPreview.js';
import {fiveHelp} from './gincanaFiveHelp.js';
import {StringSelectMenuBuilder} from 'discord.js';
import {readGincanaConfig,isOwner} from '../../services/guildConfig.js';
import {getEvent,ownTeam} from '../../services/gincanaService.js';
import {leadershipRole} from './capabilities.js';
import {decoratedContainer,footer,payload,text,row,button,customId} from '../../services/panels.js';
export async function resolveHelpProfile(guild,userId){
 const member=await guild.members?.fetch({user:userId,force:true}).catch(()=>null),c=readGincanaConfig(guild.id);
 const preview=effectivePreview(guild.id,userId),owner=isOwner(guild,userId),admin=preview?['administrator','presenter'].includes(preview.role):owner||!!(member&&!member.user.bot&&(c.adminUserId===userId||c.presenterIds?.includes(userId)||(c.adminRoleId&&member.roles.cache.has(c.adminRoleId))));
 const team=ownTeam(getEvent(guild.id),userId),role=leadershipRole(team,userId);
 return {botOwner:isBotOwner(userId),role:owner?'owner':admin?'admin':role||'member',staff:admin,owner,canReadConfig:owner||(admin&&c.adminsVeemConfig),capabilities:role==='leader'?c.leaderCapabilities:role==='vice'?c.viceCapabilities:[],team:!!team};
}
const catalog=[['administracao','🛡️ Administração','Equipe, configuração e operação'],['gincana','🏆 Gincana','Participar, equipes e pontos'],['missoes','🎯 Missões','Criar, concluir e acompanhar'],['jogos','🎮 Minijogos','Inscrição e como jogar'],['voz','🎙️ Voz e Arena','Presença e desafios ao vivo'],['reconhecimento','🏅 Resultados','Estatísticas, conquistas e histórico']];
const command=(syntax,description)=>`${emoji(commandEmoji(syntax).name)} \`${syntax}\`\n> ${description}`;
export function contextualHelp(s){
 if(readGincanaConfig(s.guildId).gincanaFlowVersion===1||getEvent(s.guildId)?.gincanaFlowVersion===1)return fiveHelp(s);
 const p=s.helpProfile||{role:'member',staff:false,owner:false,canReadConfig:false,capabilities:[],team:false},c=readGincanaConfig(s.guildId);
 if(!['catalogo',...catalog.map(v=>v[0])].includes(s.page))s.page='catalogo';
 const title=s.page==='catalogo'?'📚 Central de ajuda':catalog.find(v=>v[0]===s.page)?.[1]||'📚 Ajuda',box=decoratedContainer(s,'# '+title,'Zero Two • escolha uma categoria e siga os exemplos');
 const menu=new StringSelectMenuBuilder().setCustomId(customId(s,'catalogo-select')).setPlaceholder('📂 Catálogo de comandos').addOptions(catalog.map(([value,label,description])=>({value,label,description,emoji:controlEmoji(label),default:s.page===value})));
 if(s.page==='catalogo'){
  box.addTextDisplayComponents(text('**O que você quer fazer?**\n> Abra uma categoria no menu abaixo. Você verá apenas as opções disponíveis para o seu perfil.\n\n'+command('zero.ping','Ver se o bot está online.')+'\n\n'+command('zero.ajuda','Voltar a esta central.')));
  box.addActionRowComponents(row(menu));return payload(footer(box,s));
 }
 if(s.page==='administracao'){
  box.addTextDisplayComponents(text('### ⚙️ Comece pela configuração\n'+(p.owner?command('zero.config automatica','Ativar a gincana e configurar canais e equipes, passo a passo.'):p.canReadConfig?command('zero.config gincana','Consultar a configuração salva, em privado. Somente donos alteram valores.'):'> Somente o dono do servidor ou do bot altera configurações. Administradores autorizados operam a gincana.')+'\n\n### 🏆 Gerenciar a competição\n> Abra Gincana para consultar os comandos do seu perfil.'));
  box.addActionRowComponents(row(button(s,'gincana','🏆 Gincana'),button(s,'catalogo','📚 Catálogo')));box.addActionRowComponents(row(menu));return payload(footer(box,s));
 }
 const profile={owner:'Dono',admin:'Administrador',leader:'Líder',vice:'Vice',member:'Membro'}[p.role]||'Membro';
 box.addTextDisplayComponents(text(`-# ${profile} • Gincana ${c.enabled?'Ativada':'Desativada'}`));
 let pages=[];
 if(!c.enabled){pages=[['🔴 Sistema desativado','> A gincana precisa ser ativada antes de participar.\n\n'+(p.owner?command('zero.config automatica','Siga a ativação e salve. Para editar seções: `zero.config gincana`.'):p.canReadConfig?command('zero.config gincana','Consultar valores salvos; peça a ativação ao dono.'):'Use `zero.ping` ou `zero.ajuda`. Peça ao dono para ativar a gincana.')]];}
 else if(s.page==='gincana'){
  let basic=command('zero.gincana','Abrir seu painel: administrador, líder ou membro.')+'\n\n'+command('zero.gincana ranking equipes','Consultar a classificação. Use `zero.gincana ranking membros` para pessoas.')+'\n\n'+command('zero.gincana inscricoes','Participar e acompanhar sua inscrição.')+(p.team?'\n\n'+command('zero.gincana meu','Ver sua equipe e seus pontos. `zero.gincana sair` pede confirmação. Motivos e entregas ficam privados.'):'');
  if(['leader','vice'].includes(p.role)){const commands={'submission.create':'entregar','representative.assign':'representantes','replacement.request':'solicitar-substituicao','team.notice':'avisar'};basic+='\n\n**👑 Liderança**\n'+command('zero.gincana lideranca','Consultar seu clã.')+'\n'+p.capabilities.filter(v=>commands[v]).map(v=>command('zero.gincana lider '+commands[v],'Ação privada habilitada para seu clã.')).join('\n');}
  pages.push(['🏁 Participar',basic]);
  if(p.staff){pages.push(['👥 Equipes e pontos',command('zero.gincana criar Vermelha','Criar uma equipe. Equipes aceitam nome ou número, como `#1`.')+'\n\n'+command('zero.gincana equipe #1 adicionar @pessoa','Adicionar integrante. Troque adicionar por remover para retirar.')+'\n\n'+command('zero.gincana lider #1 @pessoa','Definir líder. Use `zero.gincana vice #1 @pessoa` para vice.')+'\n\n'+command('zero.gincana pontos add #1 10','Dar 10 pontos a cada integrante. Para retirar: pontos remover.')+'\n\n'+command('zero.gincana pontos bonus #1 10','Dar 10 pontos fixos à equipe, sem multiplicar por pessoas.')]);
   pages.push(['📅 Eventos e inscrições',command('zero.gincana evento listar','Selecionar uma edição pelo painel; criar, iniciar, pausar e retomar ficam em Evento.')+'\n\n'+command('zero.gincana evento criar "Nome"','Criar uma edição em preparação.')+'\n\n'+command('zero.gincana inscricoes abrir','Abrir inscrições. Use o painel para fechar e revisar o sorteio.')+'\n\n'+command('zero.gincana missao modelos','Escolher um modelo de missão e configurar antes de abrir.')+'\n\n'+command('zero.gincana diagnostico','Consultar problemas e ações de reparo em privado.')]);
   pages.push(['🛠️ Mais ferramentas',command('zero.gincana anuncios','Escrever ou agendar um aviso com prévia.')+'\n\n'+command('zero.gincana equipe #1 sincronizar','Verificar cargo e canal. O reparo exige confirmação.')+'\n\n'+command('zero.gincana pontos historico','Consultar os lançamentos e motivos privados.')+'\n\n'+(p.owner?command('zero.config gincana','Editar seções e Salvar. `zero.config automatica` abre o assistente.')+'\n\n'+command('zero.gincana evento reabrir <ID>','Reabrir uma edição por engano, com motivo e confirmação. No painel de prêmios: autorizar cargo simbólico e revisar retenção.'):p.canReadConfig?command('zero.config gincana','Consultar valores salvos, somente leitura.'):'> Alterações na configuração ficam com os donos.')]);
  }
 }else if(s.page==='missoes'){pages=[['🎯 Do desafio à entrega',command('zero.gincana missao listar','Escolher uma missão e ler regras, recompensa e prazo.')+'\n\n**✅ Concluir missão**\n> No canal de missões, clique no botão para enviar sua entrega em privado. Ela segue a avaliação e as regras da atividade. Não concede pontos apenas por clicar.\n\n**📨 Acompanhar**\n> Consulte Minhas entregas no painel da missão. Respostas, anexos e avaliações ficam privados.'+(p.staff?'\n\n'+command('zero.gincana missao criar','Criar um modelo pelo painel. Configure, revise e abra quando estiver pronto.'):'')]];}
 else if(s.page==='jogos'){pages=[['🎮 Escolha e jogue',command('zero.gincana minijogo listar','Escolher um jogo no painel privado.')+'\n\n**1. 📝 Inscreva-se** — antes de começar.\n**2. 🎲 Jogue** — siga as alternativas ou envie a resposta no formulário.\n**3. 🏆 Confira o resultado** — o placar do jogo é separado dos pontos da gincana. A staff confirma os bônus. No bingo, sua cartela é privada.'+(p.staff?'\n\n**⚙️ Gerenciar jogo**\n> Configure regras e questões, depois abra a partida. Rodadas, publicação e resultados ficam nas abas de gerenciamento.':'')]];}
 else if(s.page==='voz'){pages=[['🎙️ Participe ao vivo',command('zero.gincana presenca status','Consultar presença registrada no canal de voz.')+'\n\n'+command('zero.gincana arena listar','Consultar desafios e representantes.')+'\n\n> Presença usa conexão em voz; não há gravação de áudio. Arena depende de arbitragem humana.'+(p.staff?'\n\n'+command('zero.gincana presenca diagnostico','Revisar lacunas antes de validar o clã. Configure e confirme a regra no painel.'):'')]];}
 else{pages=[['🏅 Resultados da sua equipe',command('zero.gincana estatisticas','Consultar os resultados registrados.')+'\n\n'+command('zero.gincana conquistas','Ver conquistas comprovadas.')+'\n\n'+command('zero.gincana historico','Consultar edições e resultados anteriores.')+'\n\n'+command('zero.gincana hall','Ver destaques das edições finalizadas. Ex-participantes podem aparecer com pseudônimo; os resultados históricos são preservados.')+(p.staff?'\n\n'+command('zero.gincana premios','Revisar prêmios e alertas em privado.'):'')]];}
 s.helpPage=Math.min(Math.max(s.helpPage||0,0),pages.length-1);const [heading,body]=pages[s.helpPage];box.addTextDisplayComponents(text(`### ${heading}\n${body}`));
 if(pages.length>1)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'help-topic')).setPlaceholder('📖 Assunto da gincana').addOptions(pages.map(([label],n)=>({label,value:String(n),default:n===s.helpPage})))));
 box.addActionRowComponents(row(menu));
 box.addActionRowComponents(row(button(s,'administracao','🛡️ Administração'),button(s,'catalogo','📚 Catálogo'),...(pages.length>1?[button(s,'help-prev','Anterior').setDisabled(!s.helpPage),button(s,'help-next','Próxima').setDisabled(s.helpPage===pages.length-1)]:[])));
 return payload(footer(box,s));
}
