import { execFileSync } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const candidates = [process.env.EMBER_ASSET_PYTHON, 'python', 'python3'].filter(Boolean);
if (process.platform === 'win32') {
  for (const directory of [join(homedir(), '.pyenv/pyenv-win/versions'), join(process.env.LOCALAPPDATA || join(homedir(), 'AppData/Local'), 'Programs/Python')]) {
    if (!existsSync(directory)) continue;
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a,b) => b.name.localeCompare(a.name, undefined, { numeric: true }))) {
      if (entry.isDirectory()) candidates.push(join(directory, entry.name, 'python.exe'));
    }
  }
}
let python;
for (const candidate of [...new Set(candidates)]) {
  try {
    python = execFileSync(candidate, ['-c', 'import sys, PIL; assert sys.version_info >= (3,10); print(sys.executable)'], { encoding:'utf8', windowsHide:true, stdio:['ignore','pipe','pipe'] }).trim();
    if (python) break;
  } catch { /* Skip broken shims and installations without Pillow. */ }
}
if (!python) {
  console.error('No Python 3.10+ installation with Pillow found. Install scripts/asset-requirements.txt or set EMBER_ASSET_PYTHON to your Python executable.');
  process.exit(1);
}
console.log(`Preparing workshop with ${python}`);
try {
  execFileSync(python, [resolve(root,'scripts/prepare-workshop-compositions.py')], { cwd:root, windowsHide:true, stdio:'inherit', env:{...process.env,PYTHONUTF8:'1'} });
} catch { process.exit(1); }
if (process.argv.includes('--check')) process.exit(0);

const { createServer } = await import('vite');
const server = await createServer({ root, configFile:resolve(root,'vite.config.ts'), server:{host:'127.0.0.1',strictPort:false,open:process.argv.includes('--no-open')?false:'/__living-core'} });
await server.listen();
const address = server.httpServer.address();
console.log(`Workshop preview: http://127.0.0.1:${address.port}/__living-core`);
console.log('Expand Workshop review · VA06 personalisation. This launches the browser preview; stop with Ctrl+C.');
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,async()=>{await server.close();process.exit(0);});
