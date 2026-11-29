import {GAME_TYPES,choiceGame,textGame,questionFor,gameRemaining} from './gameRules.js';
import {gameStandings} from './gameService.js';
const SYMBOLS=['🍓','🌙','🐱','⭐','🎈','🍀','💎','🌸'];
export function gameView(e,m,userId,{admin=false,now=Date.now()}={}){
 const g=m.game,p=g.participants[userId],team=e.teams.find(t=>t.members.includes(userId)),bound=p&&p.teamId===team?.id&&!p.withdrawnAt&&!p.revokedAt,state=bound?g.teams[team.id]:null;
 const view={id:m.id,title:m.title,kind:g.kind,label:GAME_TYPES[g.kind],status:m.status,rules:m.rules,seconds:Math.ceil(gameRemaining(m,now)/1000),round:g.roundIndex+1,totalRounds:g.questions.length,roundClosed:g.roundClosed,registered:!!(p&&!p.withdrawnAt&&!p.revokedAt),eligible:!!bound,participants:Object.values(g.participants).filter(p=>!p.withdrawnAt&&!p.revokedAt).length,settings:{seconds:g.settings.seconds,points:g.settings.points,penalty:g.settings.penalty,attemptLimit:g.settings.attemptLimit,placements:g.settings.placements},ownScore:state?.score??null,stage:state?.stage??null,notice:g.clockReview?'Relógio incerto: retomada explícita da staff necessária.':null};
 if(state&&['open','paused','closed'].includes(m.status)){
  if(choiceGame(g.kind)||textGame(g.kind)){const q=questionFor(m,team.id);if(q){view.prompt=q.prompt;view.options=q.options;view.hints=q.hints.slice(0,g.kind==='treasure'?q.hints.length:g.releasedHints);view.scrambled=q.scrambled;}view.complete=state.completedAt!=null;view.attempts=state.attempts[g.kind==='treasure'?state.stage:g.roundIndex]||0;}
  if(g.kind==='memory'){const b=state.memory;view.memory=b.layout.map((v,i)=>b.found.includes(i)||b.faceUp.includes(i)?SYMBOLS[v]:'❔');view.found=[...b.found];view.moves=b.moves;}
  if(g.kind==='bingo'){view.card=[...g.cards[userId]];view.claimed=state.completedAt!=null;view.claimAttempts=g.claimAttempts[userId]||0;}
  if(g.kind==='vote'){view.candidates=g.candidateTeamIds.filter(tid=>e.teams.some(t=>t.id===tid)&&(!g.settings.noSelfVote||tid!==team.id));view.voted=!!g.votes[userId];}
 }
 if(g.kind==='bingo'){view.draws=[...g.draws];view.drawCommitment=g.drawCommitment;if(['closed','cancelled'].includes(m.status))view.drawOrder=[...g.drawOrder];}
 if(admin)view.staff={participants:Object.entries(g.participants).map(([userId,p])=>({userId,...p})),questions:g.questions.map(q=>({prompt:q.prompt,options:q.options,hints:q.hints,scrambled:q.scrambled})),history:g.history.slice(-10),awards:m.awards.map(a=>({id:a.id,teamId:a.teamId,points:a.reversedAt?0:a.points}))};
 if(admin||m.result)view.standings=gameStandings(m).map(v=>({...v,teamNumber:e.teams.find(t=>t.id===v.teamId)?.number}));
 if(m.result)view.result=m.result.placements.map(v=>{const a=m.awards.find(a=>a.teamId===v.teamId);return {teamId:v.teamId,place:v.place,score:v.score,points:a?(a.reversedAt?0:a.points):v.points};});
 return view;
}
