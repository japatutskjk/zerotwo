import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zeroworker-'));
process.env.KYOTA_DATA_DIR=dir;
const moduleAt=rel=>import(pathToFileURL(path.resolve('src',rel)));
const config=await moduleAt('services/guildConfig.js');
const events=await moduleAt('modules/gincana/eventService.js');
const {processScheduledJobs}=await moduleAt('modules/gincana/schedulerService.js');
const {processOutbox}=await moduleAt('modules/gincana/outboxService.js');
const gid='100000000000000001';
config.setGincanaConfig(gid,{enabled:true,scheduler:{enabled:true}});
events.createEvent(gid,'Benchmark');
const file=path.join(dir,'gincanas.json'),data=JSON.parse(fs.readFileSync(file));
data[gid][0].benchmarkPadding='x'.repeat(6*1024*1024);
fs.writeFileSync(file,JSON.stringify(data));
for(const [name,run] of [['outbox',()=>processOutbox(gid,{})],['scheduler',()=>processScheduledJobs(gid)]]){
 await run();const times=[];
 for(let i=0;i<15;i++){const t=performance.now();await run();times.push(performance.now()-t)}
 console.log(name,'median',times.sort((a,b)=>a-b)[7]);
}
fs.rmSync(dir,{recursive:true});
