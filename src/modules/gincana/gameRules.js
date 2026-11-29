import {randomInt, createHash} from 'node:crypto';
import {sealAnswer, normalizeAnswer, matchesAnswer} from './missionTemplates.js';
import {userError} from '../../services/chatPrompt.js';

export const GAME_TYPES = Object.freeze({quiz:'Quiz competitivo',word:'Adivinhe a palavra',who:'Quem sou eu?',anagram:'Anagrama',code:'Código secreto',memory:'Memória',tf:'Verdadeiro ou falso',quick:'Resposta rápida',treasure:'Caça ao tesouro',bingo:'Bingo Myroth',vote:'Batalha de votação',flash:'Desafio relâmpago'});
export const choiceGame = kind => ['quiz','tf'].includes(kind);
export const textGame = kind => ['word','who','anagram','code','quick','treasure','flash'].includes(kind);
export function integer(v,lo,hi){if(!Number.isSafeInteger(v)||v<lo||v>hi)throw userError(`Número inteiro entre ${lo} e ${hi}.`);return v;}
export function clean(v,max=400){if(typeof v!=='string'||!v.trim()||v.trim().length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))throw userError(`Texto obrigatório até ${max} caracteres.`);return v.trim();}
export function shuffle(values,rng=randomInt){const result=[...values];for(let i=result.length-1;i>0;i--){const j=integer(rng(i+1),0,i);[result[i],result[j]]=[result[j],result[i]];}return result;}
export const commitment = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function gameSettings(p={}){
 if(!Array.isArray(p.allowedUsers??[]))throw userError('Representantes devem ser uma lista de IDs.');
 const allowedUsers=[...new Set(p.allowedUsers||[])];if(!Array.isArray(p.allowedUsers??[])||allowedUsers.length>200||allowedUsers.some(id=>typeof id!=='string'||!/^\d{17,20}$/.test(id)))throw userError('Representantes: até 200 IDs válidos.');
 if(p.noSelfVote!==undefined&&typeof p.noSelfVote!=='boolean')throw userError('noSelfVote deve ser booleano.');
 const placements=p.placements??[10];if(!Array.isArray(placements)||!placements.length||placements.length>25||placements.some(n=>!Number.isSafeInteger(n)||n<0||n>1000000))throw userError('Tabela de bônus: 1–25 inteiros de 0–1000000.');
 return {seconds:integer(p.seconds??60,10,3600),points:integer(p.points??10,1,1000),penalty:integer(p.penalty??0,0,1000),attemptLimit:integer(p.attemptLimit??3,1,100),allowedUsers,noSelfVote:p.noSelfVote??true,placements:[...placements]};
}
export function buildQuestion(kind,input,rng){
 const prompt=clean(input.prompt),hints=input.hints??[];if(!Array.isArray(hints)||hints.length>10||hints.some(v=>typeof v!=='string'||!v.trim()||v.length>300))throw userError('Até dez pistas de 1–300 caracteres.');
 let options=[],answer=input.answer,scrambled=null;
 if(choiceGame(kind)){
  options=kind==='tf'?['Verdadeiro','Falso']:input.options;
  if(!Array.isArray(options)||options.length<2||options.length>4||options.some(v=>typeof v!=='string'||!v.trim()||v.length>100)||new Set(options.map(normalizeAnswer)).size!==options.length)throw userError('Quiz exige 2–4 alternativas distintas de até 100 caracteres.');
  if(kind==='tf'){if(!['0','1',0,1,true,false].includes(answer))throw userError('V/F: answer 0/true para verdadeiro; 1/false para falso.');answer=answer===true?'0':answer===false?'1':String(answer);}
  else answer=String(integer(Number(answer),0,options.length-1));
 }else answer=clean(answer,200);
 if(kind==='anagram'){
  const letters=normalizeAnswer(answer);if(!/^[\p{L}\p{N}]{3,30}$/u.test(letters)||new Set([...letters]).size<2)throw userError('Anagrama: palavra de 3–30 letras/números, com símbolos distintos e sem espaços.');
  scrambled=shuffle([...letters],rng).join('');if(scrambled===letters)scrambled=letters.slice(1)+letters[0];
 }
 return {prompt,options:options.map(v=>v.trim()),answer:sealAnswer(String(answer)),hints:hints.map(v=>v.trim()),scrambled};
}
export function checkGameContent(m){
 const g=m.game,n=g.questions.length;
 if((choiceGame(g.kind)&&!n)||(textGame(g.kind)&&!n))throw userError('Configure as questões/etapas antes de abrir.');
 if(textGame(g.kind)&&g.kind!=='treasure'&&n!==1)throw userError('Este jogo usa uma questão; quiz/VF/tesouro usam rodadas/etapas.');
 if(['word','who'].includes(g.kind)&&g.questions[0].hints.length<2)throw userError('Palavra/Quem sou eu exigem pelo menos duas pistas progressivas.');
 if(g.kind==='treasure'&&(n<2||n>5))throw userError('Tesouro exige 2–5 etapas.');
 if(g.kind==='flash'&&g.settings.seconds>300)throw userError('Desafio relâmpago: até 300 segundos.');
}
export function checkGameReady(m){
 checkGameContent(m);const g=m.game;
 if(g.kind==='vote'&&new Set(Object.values(g.participants).filter(p=>!p.revokedAt&&!p.withdrawnAt).map(p=>p.teamId)).size<2)throw userError('Votação exige pelo menos dois clãs inscritos.');
 if(!Object.values(g.participants).some(p=>!p.revokedAt&&!p.withdrawnAt))throw userError('Inscreva participantes elegíveis antes de abrir.');
}
export function questionFor(m,teamId){return m.game.questions[m.game.kind==='treasure'?(m.game.teams[teamId]?.stage||0):m.game.roundIndex];}
export function gameRemaining(m,now){const g=m.game;return Math.max(0,g.remainingMs-(g.runningSince==null?0:Math.max(0,now-g.runningSince)));}
export function addGameScore(t,delta){const value=(t.score||0)+delta;if(!Number.isSafeInteger(value)||Math.abs(value)>1000000000)throw userError('Score excedeu limite seguro do jogo.');t.score=value;}
export function sameAnswer(value,q){return matchesAnswer(value,q.answer);}
export function bingoLines(card,draws){const called=new Set(draws),line=indices=>indices.every(i=>card[i]===0||called.has(card[i]));for(let i=0;i<5;i++)if(line(Array.from({length:5},(_,j)=>i*5+j))||line(Array.from({length:5},(_,j)=>j*5+i)))return true;return line([0,6,12,18,24])||line([4,8,12,16,20]);}
