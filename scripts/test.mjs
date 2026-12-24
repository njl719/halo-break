import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const suites = readdirSync(new URL('../tests/', import.meta.url)).filter(f => f.endsWith('.mjs')).sort();
if (!suites.length) throw new Error('Missing test suites');
for (const file of suites) {
  console.log('\nRunning ' + file);
  const result = spawnSync(process.execPath, ['tests/' + file], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log('\nPassed ' + suites.length + ' test suites.');
