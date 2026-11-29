import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
function check(directory) {
  for (const entry of readdirSync(directory,{withFileTypes:true})) {
    const location = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.isDirectory()) check(location);
    else if (entry.name.endsWith('.js')) {
      const result = spawnSync(process.execPath,['--check',fileURLToPath(location)],{stdio:'inherit'});
      if(result.status !== 0) process.exit(result.status || 1);
    }
  }
}
check(new URL('../src/',import.meta.url));
console.log('Sintaxe verificada em todos os arquivos de src.');
