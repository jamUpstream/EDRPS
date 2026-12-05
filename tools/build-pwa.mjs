import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

const output = 'dist';
const worker = join(output, 'sw.js');
const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const files = (await readdir(output, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name))
  .filter(path => path !== worker)
  .sort();
const hash = createHash('sha256').update(template);
for (const path of files) hash.update(path).update(await readFile(path));
const version = hash.digest('hex').slice(0, 12);
const resources = files.map(path => relative(output, path).split(sep).join('/'));

await writeFile(worker, template.replace('/* build manifest */',
  `const build = ${JSON.stringify({ version, resources })};`));
console.log(`PWA offline cache includes ${resources.length} files (${version}).`);
