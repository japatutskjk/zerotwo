import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {jsonStore} from '../src/services/jsonStore.js';

test('consulta da gincana isola o resultado e acompanha restore, exclusão e commit recusado',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gincana-cache-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'gincanas.json');
 const previous=process.env.KYOTA_DATA_DIR;
 process.env.KYOTA_DATA_DIR=dir;
 t.after(()=>{if(previous===undefined)delete process.env.KYOTA_DATA_DIR;else process.env.KYOTA_DATA_DIR=previous;});
 const store=jsonStore('gincanas.json',{validate:value=>assert.ok(value[0].id>0)});
 const read=()=>store.select('guild',[],items=>items);
 fs.writeFileSync(file,JSON.stringify({guild:[{id:1}]}));
 read()[0].id=123;
 assert.equal(read()[0].id,1);
 assert.throws(()=>store.change('guild',[],items=>{items[0].id=-1;}));
 assert.equal(read()[0].id,1);
 fs.writeFileSync(file+'.restore',JSON.stringify({guild:[{id:2}]}));
 fs.renameSync(file+'.restore',file);
 assert.equal(read()[0].id,2);
 store.change('guild',[],items=>{items[0].id=3;});
 assert.equal(read()[0].id,3);
 fs.unlinkSync(file);
 assert.deepEqual(read(),[]);
});
