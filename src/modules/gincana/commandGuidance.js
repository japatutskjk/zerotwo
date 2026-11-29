import {readGincanaConfig} from '../../services/guildConfig.js';
import {getEvent} from '../../services/gincanaService.js';
import {identifyError} from '../../services/errorPatterns.js';
export function commandUsage(name,args=[]){
 const a=args[0]?.toLowerCase(),v=args[1]?.toLowerCase();
 if(name==='config')return 'Use `zero.config automatica` para o passo a passo, `zero.config automatica padrao` para preparar um teste completo, ou `zero.config gincana` para editar uma seção. Somente donos alteram configurações.';
 if(name==='ajuda')return 'Use `zero.ajuda` e escolha uma categoria.';
 if(name==='resetar')return 'Use `zero.resetar`, revise a confirmação e escolha apagar ou cancelar. Apenas donos e administradores configurados podem confirmar.';
 if(name==='ping')return 'Use `zero.ping`.';
 if(name!=='gincana')return 'Consulte `zero.ajuda` para ver como usar os comandos disponíveis.';
 const usages={criar:'zero.gincana criar <nome da equipe>',remover:'zero.gincana remover <nome ou #número>',lider:'zero.gincana lider <equipe> <@pessoa ou ID>',vice:'zero.gincana vice <equipe> <@pessoa, ID ou remover>',equipe:'zero.gincana equipe <nome ou #número> [membros|adicionar @pessoa|remover @pessoa|transferir @pessoa destino|sincronizar|reparar]',pontos:v==='estornar'?'zero.gincana pontos estornar <ID do lançamento>':v==='historico'?'zero.gincana pontos historico [equipe ou @pessoa]':'zero.gincana pontos add|remover|bonus|bonusremover <equipe ou @pessoa> <quantidade>',evento:'zero.gincana evento listar|criar "Nome"|selecionar <ID>|iniciar|pausar|retomar|finalizar|arquivar|historico',missao:'zero.gincana missao listar|ver <ID>|criar "Título" <pontos>|premiar <ID> <equipe>|resultado <ID>',ranking:'zero.gincana ranking [equipes|membros|equipe <nome ou #número>]',inscricoes:'zero.gincana inscricoes [abrir|fechar|listar|sortear|espera|exportar]',entregas:'zero.gincana entregas [missão] ou zero.gincana entregas avaliar <protocolo>',minijogo:'zero.gincana minijogo [listar|criar|abrir|encerrar|resultado|cancelar]',presenca:'zero.gincana presenca status|diagnostico|validar <clã>|configurar',anuncios:'zero.gincana anuncios',diagnostico:'zero.gincana diagnostico',estatisticas:'zero.gincana estatisticas',conquistas:'zero.gincana conquistas',hall:'zero.gincana hall',historico:'zero.gincana historico',premios:'zero.gincana premios',revisao:'zero.gincana revisao'};
 return Object.hasOwn(usages,a)?`Como usar: \`${usages[a]}\`. Equipes aceitam nome ou número fixo; substitua os campos entre < > pelos valores reais.`:'Use `zero.gincana` para abrir o painel, `zero.gincana ajuda` ou `zero.ajuda` para consultar os comandos.';
}
export function usageProblem(name,args=[]){
 if(name!=='gincana')return null;const a=args[0]?.toLowerCase(),v=args[1]?.toLowerCase(),n=args.length;
 let bad=(['criar','remover','equipe'].includes(a)&&n<2)||(['lider','vice'].includes(a)&&n<3);
 if(a==='lider'&&['representantes','entregar','solicitar-substituicao','avisar'].includes(v))bad=false;
 if(a==='equipe'&&n>=3&&['adicionar','add','remover','transferir'].includes(args.at(-1)?.toLowerCase()))bad=true;
 if(a==='equipe'){const at=args.findIndex(x=>x.toLowerCase()==='transferir');if(at>1&&args.length-at<3)bad=true;}
 if(a==='pontos')bad=!['add','remover','bonus','bonusremover','historico','estornar'].includes(v)||(['add','remover','bonus','bonusremover'].includes(v)&&n<4)||(v==='estornar'&&n<3);
 if(a==='evento'&&['criar','selecionar','editar'].includes(v)&&n<3)bad=true;
 if(a==='missao'&&(['ver','editar','publicar','agendar','abrir','pausar','retomar','encerrar','cancelar','resultado','participantes'].includes(v)&&n<3))bad=true;
 if(a==='missao'&&((v==='premiar'&&n<4)||(v==='corrigir'&&n<5)||(v==='criar'&&n===3)))bad=true;
 if(a==='ranking'&&v==='equipe'&&n<3)bad=true;
 if(a==='entregas'&&v==='avaliar'&&n<3)bad=true;
 return bad?'Faltam informações para executar o comando.\n'+commandUsage(name,args):null;
}
const family=i=>({zr1:'resetar',config:'config',cfgview:'config',setup:'config',ajuda:'ajuda'}[i?.customId?.split(':')[0]]||'gincana');
export function guidedError(error,source={},meta={}){
 const defaults={rf1:['inscricoes'],rfp1:['inscricoes'],mp1:['missao'],mj1:['minijogo'],vi1:['presenca'],kr1:['premios']};const name=meta.command||family(source),args=meta.args||defaults[source.customId?.split(':')[0]]||[],base=error?.publicMessage||'Não foi possível concluir a operação. O erro foi registrado para o dono do bot.';
 if(error?.setupPrivacyResource)return String(base).slice(0,1950);
 const tips=[];let c,e;try{if(source.guildId||source.guild?.id){const gid=source.guildId||source.guild.id;c=readGincanaConfig(gid);e=getEvent(gid);}}catch{}
 if(c?.gincanaFlowVersion===1){const p=identifyError(error),code=String(error?.code||error?.name||'Error').replace(/[^\w.-]/g,'').slice(0,60),friendly=String(error?.publicMessage||p.cause).replace(/dono do bot ou do servidor/gi,'dono ou administrador configurado').replace(/zero\.gincana evento criar[^`\n]*/g,'zero.gincana abrir <nome>').replace(/zero\.gincana evento listar/g,'zero.gincana');const usage=p.type==='usage'?commandUsage(name,args):'';return ['`'+code+'` — **'+p.label+'**','**O que ocasionou:** '+friendly,'**Como solucionar:** '+p.solution,...(usage?[usage]:[]),...(!p.known?['Peça ao responsável para analisar o erro em código e o registro enviado ao owner.']:[])].join('\n\n').slice(0,1950);}
 const text=String(error?.publicMessage||'');
 if(name==='gincana'&&c&&!c.enabled)tips.push('O dono do bot ou do servidor deve ativar e configurar em `zero.config automatica` (ou `zero.config gincana` → Ativar → Salvar alterações).');
 else if(name==='gincana'&&c&&!e)tips.push('Falta uma edição. Um administrador pode criar com `zero.gincana evento criar "Nome da edição"`; o dono também pode usar `zero.config automatica`.');
 if(/administrador|dono|autoriz|permissão|permissões|staff|capacidade|habilitad/i.test(text))tips.push('Quem pode configurar: dono do bot ou do servidor. Use `zero.config gincana` → Administradores/Liderança → Salvar alterações. Ter Administrator no Discord, sozinho, não concede administração do bot.');
 if(/equipe não encontrada|nenhuma equipe|sem equipe|pertence a uma equipe|não há.*equipe/i.test(text))tips.push('Falta criar ou vincular uma equipe. Staff: `zero.gincana criar "Nome da equipe"` e `zero.gincana equipe <equipe> adicionar @pessoa`. Membro: consulte `zero.gincana inscricoes`.');
 if(/scheduler|agendamento|automação|anúncios desativad|habilite.*(agend|anúncio)/i.test(text))tips.push('O dono habilita scheduler/anúncios em `zero.config gincana` → Automação → Salvar alterações; o assistente `zero.config automatica` também abre essa seção.');
 if(/missão não encontrada|missão inexistente|crie uma missão/i.test(text))tips.push('Falta criar/selecionar uma missão. Staff: `zero.gincana missao listar` ou `zero.gincana missao criar`, configure pelo painel e confirme a abertura.');
 if(/canal|categoria/i.test(text))tips.push('O dono configura os canais em `zero.config automatica` → Canais/categorias ou `zero.config gincana` → seção correspondente → Salvar alterações. Membros devem usar os canais autorizados.');
 if(/capacidade|lotad|limite.*equipe/i.test(text))tips.push('Confira as vagas e equipes. Staff pode criar com `zero.gincana criar Nome`; o dono ajusta o limite em `zero.config gincana` → Inscrições → Salvar alterações, respeitando até 50 integrantes por equipe.');
 if(e?.status==='preparation'&&/andamento|ponto|premia/i.test(text))tips.push('A edição está em preparação. Depois de configurar, um administrador inicia com `zero.gincana evento iniciar`.');
 if(e?.status==='paused'&&/pausad|andamento|ponto|premia/i.test(text))tips.push('A edição está pausada. Staff pode retomar com `zero.gincana evento retomar`.');
 if(e&&['finished','archived'].includes(e.status)&&/encerrad|leitura|finalizad|arquivad/i.test(text))tips.push('Selecione outra edição com `zero.gincana evento listar` / `zero.gincana evento selecionar <ID>`, crie uma com `zero.gincana evento criar "Nome"` ou peça ao dono `zero.gincana evento reabrir <ID>`.');
 if(Number(error?.code)===50013||Number(error?.code)===50001)tips.push('Faltam acesso/permissões do bot. Peça ao dono para conferir o canal, Gerenciar canais/cargos e hierarquia. Staff pode consultar `zero.gincana diagnostico`.');
 if(name==='gincana'&&error?.publicMessage&&!/Como usar:|Use `zero\./.test(base))tips.push(commandUsage(name,args));
 if(name==='config'&&!text.includes('zero.config'))tips.push(commandUsage('config'));
 return [base,...new Set(tips)].join('\n\n').slice(0,1950);
}
