/**
 * A row that may wrap puts its lines at the top of its own height, whatever `alignItems` says: that only places each thing
 * within its line. So a row with a least height whose things are to stand in the middle says it of its lines as well, or a
 * page's name stands six points higher than the next page's. This finds each row that leaves it out.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** The rows in a file that have a height, may wrap and want the middle, and don't say so of their lines. */
function offMiddle(file: string, text: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const read = (node: ts.Node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const said = new Map(node.properties.flatMap((one) => (ts.isPropertyAssignment(one) ? [[one.name.getText(source), one.initializer.getText(source)] as const] : [])));
      const wraps = /'wrap'/.test(said.get('flexWrap') ?? '') && /'center'/.test(said.get('alignItems') ?? '');
      if (wraps && (said.has('minHeight') || said.has('height')) && !said.has('alignContent')) found.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`);
    }
    node.forEachChild(read);
  };
  read(source);
  return found;
}

describe('what stands in the middle of a row that may wrap', () => {
  it('is there in every row of the app', () => {
    const files = ['app', 'src'].flatMap((folder) => readdirSync(path.join(APP, folder), { recursive: true, encoding: 'utf8' }).filter((name) => /\.tsx?$/.test(name) && !/\.test\./.test(name)).map((name) => path.join(folder, name)));
    expect(files.length).toBeGreaterThan(400);
    expect(files.flatMap((file) => offMiddle(file, readFileSync(path.join(APP, file), 'utf8')))).toEqual([]);
  }, 60_000);

  it('is found missing where the row leaves it out, also where it wraps only sometimes', () => {
    const row = (rest: string) => offMiddle('a.tsx', `const a = { minHeight: 56, flexDirection: 'row', alignItems: 'center', ${rest} };`);
    expect(row(`flexWrap: 'wrap'`)).toEqual(['a.tsx:1']);
    expect(row(`flexWrap: loose ? 'wrap' : 'nowrap'`)).toEqual(['a.tsx:1']);
    expect(row(`flexWrap: 'wrap', alignContent: 'center'`)).toEqual([]);
    expect(row(`flexWrap: 'nowrap'`)).toEqual([]);
  });
});
