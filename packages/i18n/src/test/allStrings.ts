/** Every string that the app, the server and the words' own package are written with, for the checks that read them all. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(__dirname, '../../../..');
const READ = ['packages/i18n/src', 'packages/charts/src', 'apps/app/src', 'apps/server/src'];

export const ARABIC = /[\u0621-\u064A]/;

/** Every string of a file with where it stands: what is written in it, or a comma between two things that come in. */
export function strings(file: string, text: string): { at: string; said: string; joins: boolean; node: ts.Node }[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: { at: string; said: string; joins: boolean; node: ts.Node }[] = [];
  const add = (node: ts.Node, said: string, joins: boolean) => found.push({ at: `${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`, said, joins, node });
  const read = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const joins = /^[,;] $/.test(node.text) && ts.isCallExpression(node.parent) && ts.isPropertyAccessExpression(node.parent.expression) && node.parent.expression.name.text === 'join';
      add(node, node.text, joins);
    } else if (ts.isTemplateExpression(node)) {
      add(node, node.head.text + node.templateSpans.map((span) => `{}${span.literal.text}`).join(''), node.templateSpans.some((span) => /^[,;] $/.test(span.literal.text)));
    } else if (ts.isJsxText(node)) add(node, node.text, false);
    ts.forEachChild(node, read);
  };
  read(source);
  return found;
}

const files = READ.flatMap((dir) =>
  readdirSync(path.join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name) && !/(^|\/)test\/|\.test\.|\.d\.ts$/.test(name))
    .map((name) => path.join(dir, name)),
);

/** Each file with what is in it. */
export const allFiles = (): { file: string; text: string }[] => files.map((file) => ({ file, text: readFileSync(path.join(ROOT, file), 'utf8') }));
