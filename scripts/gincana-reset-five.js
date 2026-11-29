import path from 'node:path';
import {dataDirectory} from '../src/services/jsonStore.js';
import {acquireInstanceLock} from '../src/modules/gincana/instanceLock.js';
import {resetFiveData,recoverFiveReset,queueFiveReset,applyQueuedFiveReset} from '../src/modules/gincana/gincanaFiveReset.js';
const args=process.argv.slice(2),index=args.indexOf('--data-dir'),directory=path.resolve(index<0?dataDirectory():args[index+1]),apply=args.includes('--apply');let lease;
try{if(args.includes('--queue'))console.log(JSON.stringify({queued:queueFiveReset(directory)},null,2));else{if(apply){lease=acquireInstanceLock(directory);recoverFiveReset(directory);}const queued=apply?applyQueuedFiveReset(directory,lease):null;console.log(JSON.stringify(queued||resetFiveData(directory,{dryRun:!apply}),null,2));}}
catch(error){console.error('Reset recusado: '+error.message);process.exitCode=1;}finally{lease?.release();}
