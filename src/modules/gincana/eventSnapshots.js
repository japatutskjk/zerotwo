import {decideChampion,competitionFingerprint} from './championRules.js';
import {statistics} from './statisticsService.js';
import {randomUUID} from 'node:crypto';
import {ranking} from './rankingService.js';
import {snapshotHash} from './snapshotIntegrity.js';
export function finalSnapshot(event,guildId,{now=Date.now(),actorId=null}={}){
 const ordered=ranking(event),tied=ordered.filter(t=>t.points===ordered[0]?.points),myroth=event.edition?.template==='myroth';
 const champion=decideChampion(event),plan=event.recognition?.prizePlans?.find(p=>p.id===event.recognition.prizePlanId);
 const prizes=plan?{status:plan.sourceHash===competitionFingerprint(event)&&champion.status==='determined'?'authorized':'review_required',plan:structuredClone(plan),items:[]}: {status:event.prizes?.length?'recorded':'not_recorded',items:structuredClone(event.prizes||[])};
 const record={schemaVersion:1,snapshotId:randomUUID(),eventId:event.id,guildId,revision:Math.max(event.revision||1,(event.history?.at(-1)?.revision||event.history?.length||0)+1),at:new Date(now).toISOString(),actorId,name:event.name,description:event.description||'',teams:structuredClone(event.teams),scores:structuredClone(event.scores),missions:structuredClone(event.missions),ranking:ordered,members:ranking(event,'membros'),phaseResults:event.missions.filter(m=>m.awards?.length).map(m=>({missionId:m.id,title:m.title,awards:structuredClone(m.awards)})),champion,prizes,statistics:statistics(event),achievements:structuredClone(event.recognition?.achievements||[]),achievementRevocations:structuredClone(event.recognition?.revocations||[]),registration:event.registration?structuredClone(event.registration):null,edition:event.edition?structuredClone(event.edition):null};
 record.checksum=snapshotHash(record);return record;
}
