/**
 * Validates the project JSON and checks every referenced file exists with the
 * declared pixel size.   npm run validate
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateProject } from '../src/lib/validateProject.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(root, process.argv[2] || 'public/data/projects/elysian/project.json');
const doc = JSON.parse(readFileSync(file, 'utf8'));
const { errors, warnings } = validateProject(doc);

function imageSize(path) {
  const buf = readFileSync(path);
  if (buf.slice(1, 4).toString() === 'PNG') return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length) {
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
      i += 2 + len;
    }
  }
  const text = buf.slice(0, 600).toString();
  const m = text.match(/<svg[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

for (const [id, a] of Object.entries(doc.assets)) {
  const p = resolve(root, 'public/images', a.src);
  if (!existsSync(p)) {
    errors.push(`assets.${id}: file not found: public/images/${a.src}`);
    continue;
  }
  const size = imageSize(p);
  if (!size) warnings.push(`assets.${id}: could not read image size`);
  else if (a.w && (size[0] !== a.w || size[1] !== a.h)) errors.push(`assets.${id}: declared ${a.w}×${a.h} but file is ${size[0]}×${size[1]}`);
}

for (const w of warnings) console.log('  warn ', w);
for (const e of errors) console.log('  ERROR', e);
console.log(`\n${errors.length} error(s), ${warnings.length} warning(s) — ${file.replace(root + '/', '')} (revision ${doc.revision})`);
process.exit(errors.length ? 1 : 0);
