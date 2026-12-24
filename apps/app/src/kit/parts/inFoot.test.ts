/**
 * A panel keeps its button in sight in its foot while its words are scrolled, so what became of a press on it is said there
 * too, over the button: at the end of a long body nobody sees it. This reads every page and names each error that stands in
 * the body of something with a foot though it is of the button in that foot.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** What says that a change wasn't made. */
const ERROR = /^(NotSaved|Refused)$/;
/** The names a failure is held by. */
const FAILURE = /^(error|why|isError|failed|refused)$/;

type Tag = ts.JsxElement | ts.JsxSelfClosingElement;
const isTag = (node: ts.Node): node is Tag => ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node);
const head = (tag: Tag) => (ts.isJsxElement(tag) ? tag.openingElement : tag);
const given = (tag: Tag, name: string) => head(tag).attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === name);

function all<T extends ts.Node>(within: ts.Node, is: (node: ts.Node) => node is T): T[] {
  const found: T[] = [];
  const read = (node: ts.Node) => {
    if (is(node)) found.push(node);
    node.forEachChild(read);
  };
  read(within);
  return found;
}

/** What each name of the part is declared as: its value, or the call its fields are taken from. */
function names(part: ts.Node): Map<string, ts.Node> {
  const of = new Map<string, ts.Node>();
  for (const one of all(part, ts.isVariableDeclaration)) {
    if (!one.initializer) continue;
    for (const name of ts.isIdentifier(one.name) ? [one.name] : all(one.name, ts.isIdentifier)) of.set(name.text, one);
  }
  for (const one of all(part, ts.isFunctionDeclaration)) if (one.name) of.set(one.name.text, one);
  return of;
}

/** The function a part of a page is drawn by. */
function partOf(node: ts.Node): ts.Node {
  let at = node;
  while (!ts.isSourceFile(at.parent) && !(ts.isFunctionLike(at) && all(at, isTag).length)) at = at.parent;
  while (!ts.isSourceFile(at.parent)) at = at.parent;
  return at;
}

/** Everything that is read here, and in what it calls by name: `save`, `save.run`, `steps.download`. */
function reads(nodes: readonly ts.Node[], known: Map<string, ts.Node>): Set<string> {
  const found = new Set<string>();
  const seen = new Set<ts.Node>();
  const read = (node: ts.Node) => {
    if (seen.has(node)) return;
    seen.add(node);
    if (ts.isPropertyAccessExpression(node)) found.add(node.getText().replace(/[!?]/g, ''));
    if (ts.isIdentifier(node) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) && !ts.isJsxAttribute(node.parent)) {
      found.add(node.text);
      const from = known.get(node.text);
      if (from) read(from);
    }
    node.forEachChild(read);
  };
  nodes.forEach(read);
  return found;
}

/** What an error is of: `save` of `save.why`; the fields taken with it, or what sets it, where it is a name of its own. */
function sources(tag: Tag, known: Map<string, ts.Node>): Set<string> {
  const found = new Set<string>();
  const look = (node: ts.Node, deep = 0): void => {
    if (ts.isPropertyAccessExpression(node) && FAILURE.test(node.name.text)) {
      const of = node.expression.getText().replace(/[!?]/g, '');
      found.add(of.replace(/\.(failed|refused)$/, ''));
      return;
    }
    if (ts.isIdentifier(node) && deep < 3) {
      const from = known.get(node.text);
      if (from && ts.isVariableDeclaration(from)) {
        if (!ts.isIdentifier(from.name)) {
          if (FAILURE.test(node.text)) for (const { text } of all(from.name, ts.isIdentifier)) if (text !== node.text) found.add(text);
        } else if (from.initializer) look(from.initializer, deep + 1);
        return;
      }
    }
    node.forEachChild((child) => look(child, deep));
  };
  for (const name of ['error', 'why']) {
    const value = given(tag, name)?.initializer;
    if (value) look(value);
  }
  if (!found.size && ts.isConditionalExpression(tag.parent)) look(tag.parent.condition);
  return found;
}

/** A failure that is given to the part, which may be of a button of its own in the body. */
const handed = (tag: Tag, known: Map<string, ts.Node>) => ['error', 'why'].some((name) => FAILURE.test(given(tag, name)?.initializer?.getText().slice(1, -1) ?? '') && !known.has(given(tag, name)!.initializer!.getText().slice(1, -1)));

/** The errors in a body that are of the button in the foot, by their lines. */
export function outOfFoot(text: string): number[] {
  if (!/\bfoot=/.test(text) || !/<(NotSaved|Refused)\b/.test(text)) return [];
  const file = ts.createSourceFile('page.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const lines = new Set<number>();
  for (const panel of all(file, ts.isJsxElement)) {
    const foot = given(panel, 'foot');
    const errors = foot ? panel.children.flatMap((child) => all(child, isTag)).filter((tag) => ERROR.test(head(tag).tagName.getText())) : [];
    if (!foot || !errors.length) continue;
    const known = names(partOf(panel));
    const pressed = reads([foot.initializer!], known);
    const presses = panel.children.some((child) => /\b(onPress|onRetry)=/.test(child.getText()));
    for (const error of errors) if ([...sources(error, known)].some((source) => pressed.has(source)) || (!presses && handed(error, known))) lines.add(file.getLineAndCharacterOfPosition(error.getStart()).line + 1);
  }
  return [...lines];
}

describe('an error of the button in a foot', () => {
  const page = (error: string, foot: string, body = '<Field onSubmit={send} />', before = 'const save = useSave(); const send = () => save.run(act);') =>
    outOfFoot(`function Page() {\n${before}\nreturn <Panel foot={${foot}}>\n<View>${body}{${error}}</View></Panel>;\n}`);
  const go = '<Go waiting={save.busy} onPress={send}>Save</Go>';

  it('is found in the body', () => {
    expect(page('save.why ? <NotSaved why={save.why} /> : null', go)).toEqual([4]);
    expect(page('save.error ? <NotSaved error={save.error} /> : null', '<Go onPress={send}>Save</Go>')).toEqual([4]);
    expect(page('error ? <Refused error={error} /> : null', '<Go waiting={busy}>Save</Go>', '', 'const { busy, error, save } = useSaving();')).toEqual([4]);
    expect(page('failed ? <NotSaved /> : null', '<Go onPress={send}>Save</Go>', '', 'const [failed, setFailed] = useState(false); const send = () => act().catch(() => setFailed(true));')).toEqual([4]);
    expect(outOfFoot('function Form({ failed, onSave }) {\nreturn <Panel foot={<Go onPress={onSave} />}>\n<NotSaved error={failed} /></Panel>;\n}')).toEqual([3]);
    expect(page('failed ? <NotSaved error={failed} /> : null', 'foot', '', 'const apply = useMutation(); const drop = useMutation(); const failed = apply.error ?? drop.error; const foot = <Go onPress={() => apply.mutate()} />;')).toEqual([4]);
  });

  it('may stand over the button, and one of a button in the body beside that', () => {
    expect(page('null', `<>{save.why ? <NotSaved why={save.why} /> : null}${go}</>`)).toEqual([]);
    expect(page('steps.download.error ? <NotSaved error={steps.download.error} /> : null', '<Go onPress={() => steps.keep.mutate()} />', '<Second onPress={() => steps.download.mutate()} />', 'const steps = useSteps();')).toEqual([]);
  });

  it('stands in the foot on every page', () => {
    const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx'));
    expect(files.flatMap((file) => outOfFoot(readFileSync(path.join(SRC, file), 'utf8')).map((line) => `${file}:${line}`))).toEqual([]);
  }, 60_000);
});
