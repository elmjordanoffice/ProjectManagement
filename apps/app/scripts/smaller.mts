/**
 * Writes a smaller copy beside each file of the web build that has one, for the server to send in its place to a browser that
 * can read it (apps/server/src/web.ts): one for each of the two ways browsers know.
 *
 *   node scripts/smaller.mts dist
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const root = process.argv[2];
if (!root) throw new Error('Say which folder: node scripts/smaller.mts dist');

const WAYS = {
  br: (file: Buffer) => promisify(brotliCompress)(file, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: file.length } }),
  gz: (file: Buffer) => promisify(gzip)(file, { level: 9 }),
};

const files = (await readdir(root, { recursive: true, withFileTypes: true })).filter((one) => one.isFile() && /\.(?:js|css|html|json|svg|ttf|otf|ico)$/.test(one.name)).map((one) => path.join(one.parentPath, one.name));
const sent = { whole: 0, br: 0, gz: 0 };
await Promise.all(
  files.map(async (name) => {
    const file = await readFile(name);
    sent.whole += file.length;
    for (const way of ['br', 'gz'] as const) {
      const smaller = await WAYS[way](file);
      sent[way] += Math.min(smaller.length, file.length);
      if (smaller.length < file.length) await writeFile(`${name}.${way}`, smaller);
    }
  }),
);
const mb = (bytes: number) => `${(bytes / 1e6).toFixed(2)} MB`;
console.log(`${files.length} files of ${mb(sent.whole)} are sent as ${mb(sent.br)} (brotli) or ${mb(sent.gz)} (gzip)`);
