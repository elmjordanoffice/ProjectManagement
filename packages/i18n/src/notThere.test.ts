/**
 * A browser test that says some words are not on the page must look for them as the page draws them. `keepTogether` puts a
 * mark after the hyphen of "go-live", so looked for in plain letters it is never found, and the check passes whatever the
 * page says. This reads the browser tests and names every such check by its file and line.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { holdHyphens } from './lines';

type Sources = Record<string, ts.SourceFile>;

/** What says that something isn't there. */
const GONE = /^(toBeHidden|toBeEmpty)$/;
const NOT = /^(toBeVisible|toBeAttached|toBeInViewport|toHaveCount)$/;
/** What says that something that is there doesn't hold these words. */
const HOLDS = /^(toContainText|toHaveText|toHaveAccessibleName)$/;
/** What finds a thing by something other than the words on the page. */
const NOT_WORDS = /^(getByTestId|getAttribute|\w+Words)$/;
/** What puts the mark into the words, or lets it be there. */
const MARKS = /\b(drawn|holdHyphens)\b|u2060/;

const nameOf = (call: ts.CallExpression) => (ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : ts.isIdentifier(call.expression) ? call.expression.text : '');

/** What a call says is not there, where it says so: everything it looks for, or the words alone where what should not hold them has to be there. */
function gone(call: ts.CallExpression): readonly ts.Node[] {
  if (!ts.isPropertyAccessExpression(call.expression)) return [];
  const name = nameOf(call);
  const before = call.expression.expression;
  const [first] = call.arguments;
  if (GONE.test(name) || (name === 'toHaveCount' && first && /\b0\b/.test(first.getText()))) return [before];
  if (!ts.isPropertyAccessExpression(before) || before.name.text !== 'not') return [];
  return HOLDS.test(name) ? call.arguments : NOT.test(name) ? [before] : [];
}

/** Whether a thing that was given a name is looked for elsewhere too, where it has to be there: the test would have stopped if it never were. */
function provenBy(id: ts.Identifier, given: ts.Node): boolean {
  let scope: ts.Node = given.parent;
  while (!ts.isBlock(scope) && !ts.isSourceFile(scope)) scope = scope.parent;
  let proven = false;
  const read = (node: ts.Node): void => {
    if (ts.isIdentifier(node) && node.text === id.text) {
      let at: ts.Node = node;
      while (at !== scope && !(ts.isCallExpression(at) && gone(at).length) && !ts.isExpressionStatement(at)) at = at.parent;
      proven ||= ts.isExpressionStatement(at);
    }
    ts.forEachChild(node, read);
  };
  read(scope);
  return proven;
}

/** What a name is given where it is declared, among these statements. */
function declared(name: string, among: readonly ts.Statement[]): ts.Node | undefined {
  for (const s of among) {
    if (ts.isFunctionDeclaration(s) && s.name?.text === name) return s;
    const one = ts.isVariableStatement(s) ? s.declarationList.declarations.find((d) => d.name.getText() === name) : undefined;
    if (one) return one.initializer;
  }
  return undefined;
}

/** What a name was given, looked for outwards from where it is used: a value, what a loop goes through, or what another file of the tests hands out. */
function givenTo(id: ts.Identifier, files: Sources): ts.Node | undefined {
  const named = new RegExp(`\\b${id.text}\\b`);
  for (let at: ts.Node | undefined = id.parent; at; at = at.parent) {
    if (ts.isForOfStatement(at) && named.test(at.initializer.getText())) return at.expression;
    const given = ts.isBlock(at) || ts.isSourceFile(at) ? declared(id.text, at.statements) : undefined;
    if (given) return given;
    if (!ts.isSourceFile(at)) continue;
    const from = at.statements.find((s): s is ts.ImportDeclaration => ts.isImportDeclaration(s) && named.test(s.importClause?.namedBindings?.getText() ?? ''))?.moduleSpecifier;
    return from && ts.isStringLiteral(from) ? declared(id.text, files[path.basename(from.text)]?.statements ?? []) : undefined;
  }
  return undefined;
}

/** Whether what is called marks the words it is given: `drawn` itself, or a helper that goes through it. */
function marks(node: ts.Node, files: Sources, seen = new Set<ts.Node>()): boolean {
  if (seen.has(node)) return false;
  seen.add(node);
  if (MARKS.test(node.getText())) return true;
  if (ts.isIdentifier(node)) {
    const given = givenTo(node, files);
    return !!given && marks(given, files, seen);
  }
  return !!ts.forEachChild(node, (child) => marks(child, files, seen) || undefined);
}

/** One thing of several that were given a name together: `USERS.noura.name`. */
function partOf(node: ts.Node, files: Sources): ts.Node | undefined {
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) return partOf(node.expression, files);
  if (ts.isIdentifier(node)) {
    const given = givenTo(node, files);
    return given && partOf(given, files);
  }
  if (!ts.isPropertyAccessExpression(node)) return node;
  const whole = partOf(node.expression, files);
  return whole && ts.isObjectLiteralExpression(whole) ? whole.properties.find((p): p is ts.PropertyAssignment => ts.isPropertyAssignment(p) && p.name.getText() === node.name.text)?.initializer : undefined;
}

/** The words of a pattern, without what stands for other letters. */
const inPattern = (source: string) =>
  source
    .replace(/\[(?:\\.|[^\]\\])*\]/g, ' ')
    .replace(/\\([a-zA-Z])/g, ' ')
    .replace(/\\(.)/g, '$1');

/** The words that are looked for in a part of a test, as they are written there. */
function wordsIn(node: ts.Node, files: Sources, seen = new Set<ts.Node>()): string[] {
  if (seen.has(node)) return [];
  seen.add(node);
  // What was fetched or opened before is no part of what is looked for.
  if (ts.isAwaitExpression(node) || ts.isTypeNode(node)) return [];
  if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) return [node.text];
  if (ts.isRegularExpressionLiteral(node)) return [inPattern(node.text.slice(1, node.text.lastIndexOf('/')))];
  if (ts.isIdentifier(node)) {
    const given = givenTo(node, files);
    return !given || (ts.isCallExpression(given) && provenBy(node, given)) ? [] : wordsIn(given, files, seen);
  }
  if (ts.isPropertyAccessExpression(node)) return wordsIn(partOf(node, files) ?? node.expression, files, seen);
  if (ts.isPropertyAssignment(node)) return wordsIn(node.initializer, files, seen);
  if (ts.isCallExpression(node)) {
    const name = nameOf(node);
    if (ts.isIdentifier(node.expression) && marks(node.expression, files)) return [];
    if (name === 'expect') return node.arguments[0] ? wordsIn(node.arguments[0], files, seen) : [];
    const own = NOT_WORDS.test(name) ? [] : node.arguments.slice(/ocator$/.test(name) ? 1 : 0);
    return [...wordsIn(node.expression, files, seen), ...own.flatMap((a) => wordsIn(a, files, seen))];
  }
  const all: string[] = [];
  ts.forEachChild(node, (child) => void all.push(...wordsIn(child, files, seen)));
  return all;
}

/** Every check that says a word with a hyphen isn't there, and looks for it in plain letters. */
function inPlainLetters(texts: Record<string, string>): string[] {
  const files: Sources = Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, ts.createSourceFile(`${name}.ts`, text, ts.ScriptTarget.Latest, true)]));
  const found: string[] = [];
  for (const [name, file] of Object.entries(files)) {
    const read = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const plain = gone(node).flatMap((part) => wordsIn(part, files)).filter((words) => holdHyphens(words) !== words);
        if (plain.length) found.push(`${name}.ts:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${[...new Set(plain)].join(' | ')}`);
      }
      ts.forEachChild(node, read);
    };
    read(file);
  }
  return found;
}

describe('a check that words are not on the page', () => {
  const one = (text: string, more: Record<string, string> = {}) => inPlainLetters({ 'a.spec': text, ...more });

  it('is found where it looks for a word with a hyphen in plain letters', () => {
    expect(one("await expect(page.getByText('Project kick-off')).toHaveCount(0);")).toEqual(['a.spec.ts:1 Project kick-off']);
    expect(one("await expect(row.filter({ hasText: /^Go-live/ })).toBeHidden();")).toHaveLength(1);
    expect(one("await expect(page.getByRole('main')).not.toContainText('CR-1');")).toHaveLength(1);
    expect(one("await expect(list, 'why').toHaveCount(open ? 1 : 0);\nconst list = page.getByText(`${who}’s check-in`);")).toHaveLength(1);
    expect(one("const card = page.getByRole('dialog', { name: 'Your stand-up' });\nawait expect(card).toHaveCount(0);\nawait expect(card).toBeHidden();")).toHaveLength(2);
  });

  it('is found where the word was given a name, stands in a list, or comes from another file', () => {
    expect(one("const PHASE = 'Project kick-off';\ntest('x', async () => {\n  await expect(page.getByText(PHASE)).toHaveCount(0);\n});")).toEqual(['a.spec.ts:3 Project kick-off']);
    expect(one("const row = (p: Page) => p.getByText('Stand-up');\nawait expect(row(page)).toHaveCount(0);")).toHaveLength(1);
    expect(one("for (const name of ['Sprint', 'Stand-up']) await expect(page.getByRole('link', { name })).toHaveCount(0);")).toHaveLength(1);
    expect(one("import { LATE } from './names';\nawait expect(page.getByText(LATE)).toHaveCount(0);", { names: "export const LATE = 'A late go-live';" })).toHaveLength(1);
  });

  it('is left alone where it reads the words as they are drawn, or reads no words', () => {
    for (const fine of [
      "await expect(page.getByText(drawn('Project kick-off'))).toHaveCount(0);",
      "await expect(page.getByRole('link', { name: new RegExp(`^${drawn('Go-live day')}`) })).toHaveCount(0);",
      'await expect(page.getByText(/^Go-\\u2060?live [a-z-]+ \\d+-\\d+/)).toHaveCount(0);',
      "const tile = (page: Page, name: string) => page.getByText(drawn(name));\nawait expect(tile(page, 'Go-live')).toHaveCount(0);",
      "const LIVE = 'Go-\\u2060?live';\nfunction words(text: string) {\n  return new RegExp(text.replace('Go-live', LIVE));\n}\nawait expect(page).not.toHaveText(words('Go-live stays'));",
      "await expect(page.getByTestId('since-empty')).toHaveCount(0);",
      "await expect(page.locator('[data-open-sheet]')).toHaveCount(0);",
      "await expect(page.getByText('server-sizing.txt')).toHaveCount(0);",
      "await expect(page.getByText('Project kick-off')).toHaveCount(1);",
      "const page = await open(browser, 'co-manager');\nawait expect(page.getByText('Late')).toHaveCount(0);",
      "const card = page.getByRole('dialog', { name: 'Your stand-up for today' });\nawait card.click();\nawait expect(card).toHaveCount(0);",
      "await expect(page.getByRole('list', { name: 'Four-week stretches' })).not.toContainText('Late');",
    ])
      expect(one(fine), fine).toEqual([]);
  });

  // Every browser test is parsed here: about three seconds, and longer on a busy machine.
  it('is nowhere in the browser tests: write drawn(…), or -\\u2060? in a pattern', { timeout: 30_000 }, () => {
    const e2e = path.resolve(import.meta.dirname, '../../../apps/e2e');
    const texts = Object.fromEntries(
      ['tests', 'production'].flatMap((folder) =>
        readdirSync(path.join(e2e, folder))
          .filter((file) => file.endsWith('.ts'))
          .map((file) => [path.basename(file, '.ts'), readFileSync(path.join(e2e, folder, file), 'utf8')]),
      ),
    );
    expect(Object.keys(texts).length).toBeGreaterThan(50);
    expect(inPlainLetters(texts)).toEqual([]);
  });
});
