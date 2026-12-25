/**
 * On a desktop the page beside a panel stays in use, so a person can press another row while the panel of the one before is
 * open. Without a `key` the panel is then the same one with another record in it: what it held of the first (a chosen file, a
 * step, a version) is shown or sent as the second's, and an answer that comes late for the first shuts it. This finds the
 * panels that are given something out of what a person opened, and have no `key` of it. It finds only what stands in one
 * component: a panel it doesn't name may lack one all the same.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Those that are one panel for whatever is opened in them, and why. */
const ONE: Record<string, string> = {
  'conversation/ConversationPage.tsx Over': 'what it opens has a key of its own',
  'customReports/CustomPage.tsx Keep': 'the page has one answer to keep',
  'plan/TaskSheet.tsx TaskPanel': 'a person goes from one task to another within it, and its parts have a key of their own',
  'today/all/MatterPanel.tsx Forms': 'what it opens has a key of its own',
};

const isName = (node: ts.Node): node is ts.Identifier => ts.isIdentifier(node) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node);

/** The names a piece of code reads. `within` goes into its functions too. */
function read(code: ts.Node, within = false): Set<string> {
  const names = new Set<string>();
  const go = (node: ts.Node) => {
    if (!within && ts.isFunctionLike(node)) return;
    if (isName(node)) names.add(node.text);
    node.forEachChild(go);
  };
  go(code);
  return names;
}

/** What a person's presses decide in a component: what its states hold, and what is looked up by them. */
function chosenIn(component: ts.Node): Set<string> {
  const declared: ts.VariableDeclaration[] = [];
  const go = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node)) declared.push(node);
    if (node === component || !ts.isFunctionLike(node)) node.forEachChild(go);
  };
  go(component);
  const chosen = new Set<string>();
  for (const { name, initializer } of declared) {
    const first = ts.isArrayBindingPattern(name) ? name.elements[0] : undefined;
    if (first && ts.isBindingElement(first) && initializer && ts.isCallExpression(initializer) && /^(useState|useHere)$/.test(initializer.expression.getText())) chosen.add(first.name.getText());
  }
  for (let before = -1; before !== chosen.size; ) {
    before = chosen.size;
    for (const { name, initializer } of declared) if (ts.isIdentifier(name) && initializer && !ts.isFunctionLike(initializer) && [...read(initializer, true)].some((used) => chosen.has(used))) chosen.add(name.text);
  }
  return chosen;
}

/** The panels of a page that are given something of what was opened, without a `key`. */
export function unkeyed(text: string): string[] {
  if (!text.includes('onClose=')) return [];
  const file = ts.createSourceFile('page.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const go = (node: ts.Node) => {
    node.forEachChild(go);
    if (!ts.isJsxSelfClosingElement(node) && !ts.isJsxOpeningElement(node)) return;
    const given = node.attributes.properties;
    const named = given.flatMap((one) => (ts.isJsxAttribute(one) ? [one.name.getText()] : []));
    if (!named.includes('onClose') || named.includes('key')) return;
    // What has to be so for it to be drawn, up to the component it stands in.
    const asked = new Set<string>();
    let within: ts.Node = node;
    for (; within.parent && !ts.isFunctionLike(within); within = within.parent) {
      const { parent } = within;
      if (ts.isConditionalExpression(parent) && parent.condition !== within) read(parent.condition).forEach((name) => asked.add(name));
      if (ts.isBinaryExpression(parent) && parent.right === within) read(parent.left).forEach((name) => asked.add(name));
    }
    const chosen = chosenIn(within);
    const gets = given.some((one) => [...(ts.isJsxSpreadAttribute(one) ? read(one.expression) : one.initializer ? read(one.initializer) : [])].some((name) => asked.has(name) && chosen.has(name)));
    if (gets) found.push(node.tagName.getText());
  };
  go(file);
  return found;
}

describe('a panel for one of several', () => {
  const page = (state: string, panel: string) => unkeyed(`function Page() {\n${state}\nreturn <><Rows />${panel}</>;\n}`);
  const open = 'const [open, setOpen] = useState<Open | null>(null);';

  it('is found where nothing says which one it is', () => {
    expect(page(open, '{open ? <Leave of={open} onClose={shut} /> : null}')).toEqual(['Leave']);
    expect(page(open, "{open?.is === 'leave' && !done ? <Leave of={open.of} onClose={shut} /> : null}")).toEqual(['Leave']);
    expect(page(open, '{open && <Leave {...open} onClose={shut} />}')).toEqual(['Leave']);
    expect(page(`${open}\nconst fact = facts.find((f) => f.id === open);`, '{fact ? <Leave fact={fact} onClose={shut} /> : null}')).toEqual(['Leave']);
  });

  it('is well with a key, and where it gets nothing of what was opened', () => {
    expect(page(open, '{open ? <Leave key={open.id} of={open} onClose={shut} /> : null}')).toEqual([]);
    expect(page(open, "{open === 'export' ? <Export of={page} onClose={() => setOpen(null)} /> : null}")).toEqual([]);
    expect(page(open, "{open?.is === 'add' ? <Add onClose={() => shut(open)} /> : null}")).toEqual([]);
    expect(page('const { data } = useQuery(ask);', '{data ? <Facts of={data} onClose={onClose} /> : null}')).toEqual([]);
  });

  it('has a key on every page', () => {
    const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx') && !file.includes('.test.'));
    const found = files.flatMap((file) => unkeyed(readFileSync(path.join(SRC, file), 'utf8')).map((panel) => `${file} ${panel}`));
    expect(found.filter((panel) => !(panel in ONE))).toEqual([]);
    expect(Object.keys(ONE).filter((panel) => !found.includes(panel))).toEqual([]);
  }, 60_000);
});
