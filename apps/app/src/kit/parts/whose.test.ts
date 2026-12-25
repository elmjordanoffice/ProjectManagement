/**
 * A panel or a row that has a `key` is drawn for one of several records. Where the page hands all of them the same mutation,
 * its error is of whichever was pressed last, so one record's failure would stand under the next one's name. Such a page makes
 * its change with `useChangeOf` (lib/changeOf.ts), which has no error but a record's own. This finds the parts with a `key`
 * that draw the error of a change they were handed. A part it doesn't name may do so all the same: it follows no change
 * through a part that has no `key` itself.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Those whose change is never of another record, and why. */
const ONE: Record<string, string> = {
  'plans/ApprovePlan.tsx ApprovePlan approve': 'a page approves one version, the one that is open',
};

function all<T extends ts.Node>(within: ts.Node, is: (node: ts.Node) => node is T): T[] {
  const found: T[] = [];
  const read = (node: ts.Node) => {
    if (is(node)) found.push(node);
    node.forEachChild(read);
  };
  read(within);
  return found;
}

const plain = (node: ts.Node) => node.getText().replace(/[!?\s]/g, '');
const names = (node: ts.Node) => all(node, ts.isIdentifier).map((n) => n.text);
const isTag = (node: ts.Node): node is ts.JsxSelfClosingElement | ts.JsxOpeningElement => ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node);
/** What a longer name begins with: `steps` of `steps.figure`. */
const first = (name: string) => name.split('.')[0]!;
const isPlainName = (node: ts.Node) => /^[\w$.]+$/.test(plain(node));

/** The changes out of its props whose error a component draws without asking whose it is. */
function drawn(component: ts.FunctionDeclaration): string[] {
  const handed = new Set(component.parameters[0] ? names(component.parameters[0].name) : []);
  const declared = all(component, ts.isVariableDeclaration).filter((d) => d.initializer);
  /** `const { plan } = acts`, `const save = of ? acts.correct : acts.write`, and `const { error } = acts.plan`. */
  const from = (code: ts.Expression) => (ts.isConditionalExpression(code) ? [code.whenTrue, code.whenFalse] : [code]);
  const errors: string[] = [];
  for (const { name, initializer } of declared) {
    const parts = from(initializer!);
    if (!parts.every((part) => isPlainName(part) && handed.has(first(plain(part))))) continue;
    if (ts.isObjectBindingPattern(name) && name.elements.some((e) => (e.propertyName ?? e.name).getText() === 'error')) errors.push(...parts.map(plain));
    else for (const one of names(name)) handed.add(one);
  }
  for (const read of all(component, ts.isPropertyAccessExpression)) if (read.name.text === 'error' && isPlainName(read.expression)) errors.push(plain(read.expression));
  const text = component.getText().replace(/[!?]|\s+(?=\.)/g, '');
  const has = (change: string, what: string) => new RegExp(`(^|[^\\w$.])${change.replaceAll('.', '\\.')}\\.(${what})\\b`).test(text);
  return [...new Set(errors)].filter((change) => handed.has(first(change)) && has(change, 'mutate|mutateAsync') && !has(change, 'variables'));
}

/** Every part with a `key` in these files that draws the error of a change it was handed: `file Part change`. */
export function anyones(files: Readonly<Record<string, string>>): string[] {
  const parsed = Object.fromEntries(Object.entries(files).map(([file, text]) => [file, ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)]));
  const parts = new Map<string, ts.FunctionDeclaration>(Object.entries(parsed).flatMap(([file, source]) => source.statements.filter(ts.isFunctionDeclaration).map((part) => [`${file} ${part.name?.text}`, part] as const)));
  /** Where a part that is drawn in a file was written. */
  const whereIs = (file: string, tag: string): string | undefined => {
    if (parts.has(`${file} ${tag}`)) return `${file} ${tag}`;
    const by = parsed[file]!.statements.filter(ts.isImportDeclaration).find((one) => all(one, ts.isImportSpecifier).some((s) => s.name.text === tag));
    return by && [`${path.join(path.dirname(file), (by.moduleSpecifier as ts.StringLiteral).text)}.tsx ${tag}`].find((one) => parts.has(one));
  };
  const keyed = new Set(
    Object.entries(parsed).flatMap(([file, source]) =>
      all(source, isTag)
        .filter((tag) => tag.attributes.properties.some((one) => ts.isJsxAttribute(one) && one.name.getText() === 'key' && !ts.isStringLiteral(one.initializer!)))
        .flatMap((tag) => whereIs(file, tag.tagName.getText()) ?? []),
    ),
  );
  return [...keyed].flatMap((part) => drawn(parts.get(part)!).map((change) => `${part} ${change}`));
}

describe('a part that is drawn for one of several', () => {
  const row = (body: string, props = '{ of, acts }', use = '<Aside key={of.id} of={of} acts={acts} />') => anyones({ 'team/Page.tsx': `import { Aside } from './Aside';\nfunction Page() {\n  return ${use};\n}`, 'team/Aside.tsx': `export function Aside(${props}) {\n${body}\n}` });

  it('is found where it draws an error that may be another one’s', () => {
    expect(row('return <Go onPress={() => acts.aside.mutate(of)}>{acts.aside.error ? <NotSaved /> : null}</Go>;')).toEqual(['team/Aside.tsx Aside acts.aside']);
    expect(row('const { aside } = acts;\naside.mutate(of);\nreturn aside.error;')).toEqual(['team/Aside.tsx Aside aside']);
    expect(row('const { error } = aside;\naside.mutate(of);\nreturn error;', '{ of, acts: { aside } }')).toEqual(['team/Aside.tsx Aside aside']);
    expect(row('const save = of ? acts.correct : acts.write;\nsave.mutateAsync(of);\nreturn save.error;')).toEqual(['team/Aside.tsx Aside save']);
  });

  it('is well where it asks whose error it is, has a change of its own, or is the only one', () => {
    expect(row('const { error } = acts.aside.of(of.id);\nacts.aside.mutate(of);\nreturn error;')).toEqual([]);
    expect(row('acts.aside.mutate(of);\nreturn acts.aside.variables?.id === of.id && acts.aside.error;')).toEqual([]);
    expect(row('const aside = useMutation(put);\naside.mutate(of);\nreturn aside.error;')).toEqual([]);
    expect(row('return read.error;', '{ of, read }')).toEqual([]);
    for (const only of ['<Aside of={of} acts={acts} />', '<Aside key="aside" of={of} acts={acts} />']) expect(row('acts.aside.mutate(of);\nreturn acts.aside.error;', '{ of, acts }', only)).toEqual([]);
  });

  it('draws its own on every page', () => {
    const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx') && !file.includes('.test.'));
    const found = anyones(Object.fromEntries(files.map((file) => [file, readFileSync(path.join(SRC, file), 'utf8')])));
    expect(found.filter((part) => !(part in ONE))).toEqual([]);
    expect(Object.keys(ONE).filter((part) => !found.includes(part))).toEqual([]);
  }, 60_000);
});
