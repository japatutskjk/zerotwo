import path from 'node:path';
import {dataDirectory} from '../src/services/jsonStore.js';
import {offlineDiagnostic} from '../src/modules/gincana/diagnosticService.js';
const at=process.argv.indexOf('--data-dir');
const directory=path.resolve(at<0?dataDirectory():process.argv[at+1]||dataDirectory());
const report=offlineDiagnostic(directory);
console.log(JSON.stringify(report,null,2));
if(!report.storage.ok)process.exitCode=1;
