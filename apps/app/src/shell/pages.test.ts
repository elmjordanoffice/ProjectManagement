import { readdirSync, readFileSync, type Dirent } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { pageAt, PAGES, shapeAt } from './pages';

const ROOT = path.resolve(import.meta.dirname, '../../app/(app)');
const routes = readdirSync(ROOT, { recursive: true, withFileTypes: true })
  // `_layout` is the frame, and `+not-found` stands for every address that is none: no link leads to either.
  .filter((file: Dirent) => file.isFile() && !/^[_+]/.test(file.name))
  .map((file) => path.join(file.parentPath, file.name))
  // Where an old address leads on, or the start does, nothing is drawn.
  .filter((file) => !readFileSync(file, 'utf8').includes('shell/Moved') && path.relative(ROOT, file) !== 'index.tsx')
  .map((file) => `/${path.relative(ROOT, file).replace(/(\/?index)?\.tsx$/, '')}`);

describe('what each page needs', () => {
  it('is known of every page there is, and of no other', () => {
    expect(Object.keys(PAGES).sort()).toEqual(routes.sort());
  });

  it('is its own code', () => {
    const lines = readFileSync(path.resolve(import.meta.dirname, 'pages.ts'), 'utf8').split('\n');
    for (const page of Object.keys(PAGES)) {
      const [, code] = /import\('([^']+)'\)/.exec(lines.find((line) => line.includes(`'${page}': {`))!)!;
      expect(code!.replace('../../app/(app)', '').replace(/\/index$/, '')).toBe(page);
    }
  });

  it('is found by an address with what is asked of it, and a page by its own name before one that could be called so', () => {
    expect(pageAt('/run/tasks?view=list&filter=late')).toBe('/run/tasks');
    expect(pageAt('/plan/documents/3f2b')).toBe('/plan/documents/[documentId]');
    expect(pageAt('/plan/documents/review')).toBe('/plan/documents/review');
    expect(pageAt('/run/sprint/3/review')).toBe('/run/sprint/[number]/review');
    expect(pageAt('/plan/documents/')).toBeNull();
    expect(pageAt('/overview')).toBeNull();
    expect(pageAt('https://example.test/plan')).toBeNull();
  });

  it('begins with its dark tile where the page has one, and with a quiet one everywhere else', () => {
    expect(['/run?view=list', '/today/all', '/run/tasks', '/organisation/projects/3f2b', '/nowhere'].map(shapeAt)).toEqual(['home', 'lead', 'plain', 'lead', 'plain']);
  });
});
