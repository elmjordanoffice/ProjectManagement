/**
 * A search says how much it found by `useFound`, once typing stops. A live region round what it found would have the whole
 * list read out at every letter, so none may hold a list.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pages = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx'));
const read = (file: string) => readFileSync(path.join(SRC, file), 'utf8');

/** Where the field and what it finds are in two files. */
const FINDS: Record<string, string> = { 'documents/DocumentsPage.tsx': 'documents/Found.tsx' };

/** The lines of a page's live regions that hold a list. */
export function readOut(text: string): number[] {
  if (!/aria-live|role="status"/.test(text)) return [];
  const file = ts.createSourceFile('page.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const lines: number[] = [];
  const look = (node: ts.Node) => {
    if (ts.isJsxElement(node)) {
      const { attributes } = node.openingElement;
      const live = attributes.properties.some((p) => ts.isJsxAttribute(p) && (/^aria-live$/.test(p.name.getText()) || p.getText() === 'role="status"'));
      if (live && node.children.some((child) => /role="list"|<(Rows|Grid|List|Listed)\b/.test(child.getText()))) lines.push(file.getLineAndCharacterOfPosition(node.getStart()).line + 1);
    }
    node.forEachChild(look);
  };
  look(file);
  return lines;
}

/** Both read every page of the app from the disk, which takes a busy machine longer than a test's five seconds. */
describe('a search', { timeout: 30_000 }, () => {
  it('tells how much it found', () => {
    const searches = pages.filter((file) => /<Field\b[^>]*\bkind="search"|<FindBox\b/.test(read(file).replace(/=>/g, '')));
    expect(searches.length).toBeGreaterThan(5);
    expect(searches.filter((file) => !/\buseFound\(/.test(read(FINDS[file] ?? file)))).toEqual([]);
  });

  it('has no list in a live region', () => {
    expect(readOut('const a = <View aria-live="polite">\n<Rows label={x} /></View>;')).toEqual([1]);
    expect(readOut('const a = <><View role="status"><Words>{says}</Words></View><Rows label={x} /></>;')).toEqual([]);
    expect(pages.flatMap((file) => readOut(read(file)).map((line) => `${file}:${line}`))).toEqual([]);
  });
});
