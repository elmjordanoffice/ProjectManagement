/**
 * Pictures as text, for whoever can read a run's log and not fetch its files.
 *
 *   pnpm exec tsx apps/e2e/phone/pictures.ts print <folder> --width 360     writes every PNG of the folder into the log, no wider than that (--last-first)
 *   pnpm exec tsx apps/e2e/phone/pictures.ts read <log> <folder>            makes files of them again from a log that was kept
 *
 * Each line is `@@ <name> <line>/<lines> <text>`, so what the log puts before a line doesn't matter, nor in which order the lines
 * come. Line 0 has the size and the sum of the whole: a picture that isn't whole is said to be so, and not written.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const LINE = 2000;
const sumOf = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

const { positionals, values } = parseArgs({ allowPositionals: true, options: { width: { type: 'string', default: '360' }, prefix: { type: 'string', default: '' }, 'last-first': { type: 'boolean', default: false } } });
const [what, from, to] = positionals;

async function print(folder: string, width: number): Promise<void> {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const files = readdirSync(folder)
    .filter((name) => name.endsWith('.png'))
    .sort();
  for (const file of values['last-first'] ? files.reverse() : files) {
    const small = await page.evaluate(
      async ({ png, most }) => {
        const drawn = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const width = Math.min(most, drawn.width);
        const canvas = Object.assign(document.createElement('canvas'), { width, height: Math.round((drawn.height * width) / drawn.width) });
        const pen = canvas.getContext('2d')!;
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(drawn, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', 0.7).split(',')[1]!;
      },
      { png: readFileSync(path.join(folder, file)).toString('base64'), most: width },
    );
    const bytes = Buffer.from(small, 'base64');
    const lines = small.match(new RegExp(`.{1,${LINE}}`, 'g'))!;
    const name = `${values.prefix}${file.replace(/\.png$/, '.webp')}`;
    console.log(`@@ ${name} 0/${lines.length} ${bytes.length}+${sumOf(bytes)}`);
    lines.forEach((line, i) => console.log(`@@ ${name} ${i + 1}/${lines.length} ${line}`));
  }
  await browser.close();
}

function read(log: string, folder: string): number {
  const found = new Map<string, string[]>();
  for (const [, name, at, text] of log.matchAll(/@@ ([\w.-]+) (\d+)\/\d+ ([A-Za-z0-9+/=]+)/g)) (found.get(name!) ?? found.set(name!, []).get(name!)!)[Number(at)] = text!;
  mkdirSync(folder, { recursive: true });
  let broken = 0;
  for (const [name, [head = '', ...lines]] of found) {
    const bytes = Buffer.from(lines.join(''), 'base64');
    const whole = head === `${bytes.length}+${sumOf(bytes)}`;
    if (whole) writeFileSync(path.join(folder, path.basename(name)), bytes);
    else broken++;
    console.log(`${whole ? 'whole ' : 'BROKEN'} ${name} ${bytes.length} bytes`);
  }
  if (!found.size) console.log('No picture in it.');
  return broken;
}

if (what === 'print' && from && !existsSync(from)) console.log(`No picture was taken: there is no ${from}.`);
else if (what === 'print' && from) await print(from, Number(values.width));
else if (what === 'read' && from && to) process.exitCode = read(readFileSync(from, 'utf8'), to) ? 1 : 0;
else throw new Error('Say print <folder> or read <log> <folder>.');
