/**
 * How Arabic joins one thing to the next (docs/design-system.md section 11.1): «و» on a figure, «ب» and «ل» on a word, and
 * its own comma and quotation marks. This reads every string of the app, the server and the words' own package, so that a
 * sentence kept beside its page is held to it as the messages are, and names each one that isn't by its file and line.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../../..');
const READ = ['packages/i18n/src', 'packages/charts/src', 'apps/app/src', 'apps/server/src'];
/** What Deputy reads stays as it was when what Deputy answers was recorded. */
const RECORDED = /^recordedOptions$/;

const ARABIC = /[\u0621-\u064A]/;

/** «و» stands apart before a bare name in Latin letters, as joinList writes it: «Excel و PDF». */
const ON_A_LATIN_NAME = /(^|[\s(«،])و(?=[A-Za-z])/;
/** On a figure it is joined, as on a word: «و6 معالم». */
const OFF_ITS_FIGURE = /(^|[\s(«،؛:])و[ \u00A0](?=\d|\{)/;
/** «بـ» and «لـ» have their stroke before a figure, a quotation or a Latin name; a word takes them joined: «بيومين». */
const OFF_ITS_WORD = /(^|[\s(«،؛:])و?[بلك]\u0640[ \u00A0\u2066-\u2069]?(?=[\u0621-\u064A])/;
/** The comma, the semicolon, the question mark and the quotation marks of an Arabic line are Arabic's own: «، ؛ ؟ «…»». */
const LATIN_MARKS = /[\u0621-\u064A][\u064B-\u0652\u2069]*[)»}\d]*[,;?](?=\s|$)|[,;?]\s+[«(]?[\u0621-\u064A]|\}[,;?] ?\{|[“”"]/;

const RULES = [ON_A_LATIN_NAME, OFF_ITS_FIGURE, OFF_ITS_WORD, LATIN_MARKS];

/** Where a comma put between two things is a style's own, by the name it is given to or by what it holds. */
const STYLE = /shadow|background|transform|transition/i;
const DRAWN = /gradient\(|cubic-bezier\(/;
/** What asks which language a line is in. */
const ASKS = /'ar'|'en'|\brtl\b|^ar$/;

const inside = (node: ts.Node, is: (at: ts.Node) => boolean): boolean => {
  for (let at: ts.Node | undefined = node; at; at = at.parent) if (is(at)) return true;
  return false;
};
const named = (node: ts.Node, rule: RegExp) => (ts.isPropertyAssignment(node) || ts.isVariableDeclaration(node) || ts.isJsxAttribute(node)) && rule.test(node.name.getText());

/** Every string of a file with where it stands: what is written in it, or a comma between two things that come in. */
function strings(file: string, text: string): { at: string; said: string; joins: boolean; node: ts.Node }[] {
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

describe('how Arabic joins one thing to the next', () => {
  const read = files.map((file) => ({ file, text: readFileSync(path.join(ROOT, file), 'utf8') }));

  it('in every string of the app, the server and the messages', { timeout: 30_000 }, () => {
    const wrong = read
      // Only a file that holds such a thing anywhere is read string by string.
      .filter(({ text }) => ARABIC.test(text) && RULES.some((rule) => rule.test(text.replaceAll('${', '{'))))
      .flatMap(({ file, text }) => strings(file, text))
      .filter(({ said, node }) => ARABIC.test(said) && RULES.some((rule) => rule.test(said)) && !inside(node, (at) => named(at, RECORDED)));
    expect(wrong.map(({ at, said }) => `${at} ${said}`)).toEqual([]);
  });

  it('in what a page puts together: a comma between two things asks which language they are in', { timeout: 30_000 }, () => {
    const wrong = read
      .filter(({ file, text }) => file.startsWith('apps/app/') && !file.includes('/theme/') && /join\('[,;] '\)|\}[,;] \$\{/.test(text))
      .flatMap(({ file, text }) => strings(file, text))
      .filter(({ said, joins, node }) => joins && !DRAWN.test(said) && !inside(node, (at) => named(at, STYLE) || (ts.isConditionalExpression(at) && ASKS.test(at.condition.getText()))));
    expect(wrong.map(({ at, said }) => `${at} ${said}`)).toEqual([]);
  });

  it('and finds one that isn’t joined so', () => {
    const wrong = ['بصيغتي Excel وPDF', 'لا عناصر و 6 معالم', 'و {count} متأخرة', 'بعد موعده بـيومين', 'جاهز لـثلاثة منها', 'سالم الحربي, وزارة الصحة', 'هل أُنجز?', 'قال “{quote}”'];
    expect(wrong.filter((said) => !RULES.some((rule) => rule.test(said)))).toEqual([]);
    const right = ['بصيغتي Excel و PDF', 'لا عناصر و6 معالم', 'أو {later}', 'بعد موعده بـ{count} أيام', 'الإصدار لـ«{version}»', 'الدروس الـ{count}', 'سالم الحربي، وزارة الصحة', '1,250 ريال', 'قال «{quote}»'];
    expect(right.filter((said) => RULES.some((rule) => rule.test(said)))).toEqual([]);
    const made = strings('a.ts', "const a = [who, party].join(', '); const b = `${who}, ${party}`; const c = `${who} (${party})`;");
    expect(made.map(({ joins }) => joins)).toEqual([true, true, false]);
  });
});
