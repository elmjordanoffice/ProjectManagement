import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = path.resolve(import.meta.dirname, '../..');
const files = ['src', 'app'].flatMap((folder) => readdirSync(path.join(APP, folder), { recursive: true, encoding: 'utf8' }).flatMap((file) => (/\.tsx?$/.test(file) && !/\.test\./.test(file) ? [path.join(folder, file)] : [])));
const read = (file: string) => readFileSync(path.join(APP, file), 'utf8');
const parts = [...read('src/shell/parts.tsx').matchAll(/import\('([^']+)'\)/g)].map(([, code]) => path.normalize(path.join('src/shell', code!)));

describe('what opens over a page', () => {
  it('is taken from shell/parts, never from its own file, which would bring it with the page', () => {
    expect(parts.filter((part) => files.includes(`${part}.tsx`))).toEqual(parts);
    const brought = files.flatMap((file) =>
      [...read(file).matchAll(/from '(\.[^']+)'/g)].flatMap(([, from]) => {
        const code = path.normalize(path.join(path.dirname(file), from!));
        return parts.includes(code) ? [`${file} brings ${code}`] : [];
      }),
    );
    expect(brought).toEqual([]);
  });
});
