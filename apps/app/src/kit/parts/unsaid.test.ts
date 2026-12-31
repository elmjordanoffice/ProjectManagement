/**
 * A change that fails is said on the page, near what was pressed. Where the press and the words are in one file, a reader of
 * it sees both. This finds the presses whose file does nothing with the failure, a page's menu above all, and `ELSEWHERE`
 * says of each where it is drawn: a part that is on the page whenever the change can be pressed.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** The press, and where what became of it is read: that part has to stand on the page whenever this can be pressed. */
const ELSEWHERE: Record<string, string> = {
  'closure/paper/Given.tsx steps.stop': 'links/LinksPanel.tsx stop',
  'closure/paper/PackPage.tsx steps.approve': 'links/ApproveGo.tsx approve',
  'living/outgoing/OutgoingPage.tsx approve': 'links/ApproveGo.tsx approve',
  'living/outgoing/OutgoingPage.tsx steps.reopen': 'living/outgoing/Given.tsx reopen',
  'plans/PlanPage.tsx changes.ask': 'plans/About.tsx ask',
  'plans/PlanPage.tsx changes.start': 'plans/About.tsx start',
  'registers/log/OpenEntry.tsx changes.confirm': 'registers/log/EntryTop.tsx confirm',
  'reports/paper/Given.tsx steps.stop': 'links/LinksPanel.tsx stop',
  'reports/paper/ReportPage.tsx steps.approve': 'links/ApproveGo.tsx approve',
  'team/useGiving.ts give': 'team/Duties.tsx giving',
};

/** What may fail without a word of its own, and why. */
const QUIET: Record<string, string> = {
  'since/MovedPanel.tsx openLine': 'the page it leads to opens all the same, and the line is there again',
  'state/session.tsx savePrefs': 'the page has changed already, and the next change sends it again',
  'today/useSince.ts openLine': 'the page it leads to opens all the same, and the line is there again',
};

const FAILURE = /^(error|isError|failureReason)$/;
/** Words or a mark that a failure sets: `say.error(…)`, `setFailed(true)`. */
const SAYS = /\berror\(|\bset[A-Z]\w*\(|\btell\(|\bfailed\b/;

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
const lastOf = (name: string) => name.slice(name.lastIndexOf('.') + 1);
const onError = (node: ts.Node) => all(node, ts.isObjectLiteralExpression).flatMap((o) => o.properties.filter((p) => p.name?.getText() === 'onError'));

const parsed = (text: string) => ts.createSourceFile('page.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const declarations = (file: ts.SourceFile) => all(file, ts.isVariableDeclaration).filter((d) => d.initializer);

/** The changes that stand in the place of a name, by their last names: `reopen` of `steps.reopen`, of `steps.reopen.of(id)`, and both of a choice. */
const changesOf = (code: ts.Node): string[] => {
  if (ts.isConditionalExpression(code)) return [code.whenTrue, code.whenFalse].flatMap(changesOf);
  if (ts.isCallExpression(code) && ts.isPropertyAccessExpression(code.expression) && code.expression.name.text === 'of') return changesOf(code.expression.expression);
  return [lastOf(plain(code))];
};

/** The changes whose failure a file reads. */
function saidIn(file: ts.SourceFile): Set<string> {
  const read = new Set(all(file, ts.isPropertyAccessExpression).filter((p) => FAILURE.test(p.name.text)).flatMap((p) => changesOf(p.expression)));
  for (const one of all(file, ts.isBindingElement)) {
    // `start: { error }`, and `const { error } = start`.
    if (!FAILURE.test((one.propertyName ?? one.name).getText())) continue;
    const from = one.parent.parent;
    if (ts.isBindingElement(from)) read.add((from.propertyName ?? from.name).getText());
    if (ts.isVariableDeclaration(from) && from.initializer) for (const one of changesOf(from.initializer)) read.add(one);
  }
  // `[steps.fresh, steps.reopen].find((s) => s.error)`.
  for (const list of all(file, ts.isArrayLiteralExpression))
    if (ts.isPropertyAccessExpression(list.parent) && ts.isCallExpression(list.parent.parent) && list.parent.parent.arguments.some((a) => all(a, ts.isPropertyAccessExpression).some((p) => FAILURE.test(p.name.text)))) for (const one of list.elements) read.add(lastOf(plain(one)));
  // `const save = of ? acts.correct : acts.write`.
  for (const { name, initializer } of declarations(file)) if (read.has(name.getText()) && ts.isConditionalExpression(initializer!)) for (const one of changesOf(initializer)) read.add(one);
  return read;
}

/** `save.mutateAsync().then(done, () => undefined)`: the press goes on only where it was saved, and leaves the failure to the page. */
function leftToThePage(call: ts.CallExpression): boolean {
  const then = call.parent;
  if (!ts.isPropertyAccessExpression(then) || !ts.isCallExpression(then.parent)) return false;
  const last = then.parent.arguments.at(-1);
  return !!last && ts.isArrowFunction(last) && last.body.getText() === 'undefined';
}

/** The changes that a file presses and whose failure it does nothing with, by name: `steps.reopen`. */
export function unsaid(text: string): string[] {
  if (!/\.mutate(Async)?\(/.test(text)) return [];
  const file = parsed(text);
  const read = saidIn(file);
  const declared = declarations(file);
  const named = (name: string) => declared.filter((d) => (ts.isIdentifier(d.name) ? [d.name] : all(d.name, ts.isIdentifier)).some((n) => n.text === name));
  const found = new Set<string>();
  for (const call of all(file, ts.isCallExpression)) {
    const to = call.expression;
    if (!ts.isPropertyAccessExpression(to) || !(to.name.text === 'mutate' || (to.name.text === 'mutateAsync' && leftToThePage(call)))) continue;
    const change = plain(to.expression);
    const names = change.split('.');
    // The server itself is asked by a longer name, inside the change: `client.outgoing.reopen.mutate()`.
    if (names.length > 2 || !/^[\w.]+$/.test(change) || /client$/i.test(names[0]!) || named(names[0]!).some((d) => /(useTRPCClient|createClient)\(|client$/i.test(d.initializer!.getText()))) continue;
    if (read.has(names.at(-1)!) || onError(call).length) continue;
    const from = names.length === 1 ? named(change) : [];
    if (from.some((d) => onError(d).some((p) => SAYS.test(p.getText())) || (ts.isCallExpression(d.initializer!) && d.initializer.arguments.some((a) => ts.isArrowFunction(a) && /\bsetFailed\(|\berror\(/.test(a.getText()))))) continue;
    found.add(change);
  }
  return [...found];
}

describe('a change that fails', () => {
  const page = (before: string, press: string, after = '') => unsaid(`function Page() {\n${before}\nreturn <><Menu groups={[[{ words, onPress: () => ${press} }]]} />${after}</>;\n}`);

  it('is found where its file says nothing of it', () => {
    expect(page('const again = useAnswer(id);', "again.mutate('made_risk')")).toEqual(['again']);
    expect(page('const steps = useSteps(page);', 'steps.reopen.mutate(undefined, { onSuccess: () => tell(w.reopened) })', '{steps.again.error ? <NotSaved /> : null}')).toEqual(['steps.reopen']);
    expect(page('const save = useMutation({ mutationFn, onError: refresh });', 'save.mutate()')).toEqual(['save']);
    expect(page('const save = useSave();', 'void save.mutateAsync(id).then(form.done, () => undefined)')).toEqual(['save']);
    expect(page('const save = useSave();', 'void save.mutateAsync(id).catch(setWhy)')).toEqual([]);
  });

  it('may be drawn, set or said, whatever name it goes by', () => {
    expect(page('const steps = useSteps(page);', 'steps.reopen.mutate()', '{steps.reopen.error ? <NotSaved /> : null}')).toEqual([]);
    expect(page('const { reopen: { error } } = steps;', 'steps.reopen.mutate()')).toEqual([]);
    expect(page('const { error } = of ? acts.correct.of(of.id) : acts.write;', 'void (acts.correct.mutate(of), acts.write.mutate(entry))')).toEqual([]);
    expect(page('const { correct } = acts;', 'correct.mutate(entry)', '{correct.of(entry.id).error ? <NotSaved /> : null}')).toEqual([]);
    expect(page('const failed = [steps.fresh, steps.reopen].find((s) => s.error)?.error;', 'steps.reopen.mutate()')).toEqual([]);
    expect(page('const save = of ? acts.correct : acts.write;', 'acts.write.mutate(entry)', '{save.error ? <NotSaved /> : null}')).toEqual([]);
    expect(page('const save = useMutation({ mutationFn, onError: (e) => say.error(why(e)) });', 'save.mutate()')).toEqual([]);
    expect(page('const drop = useDrop(() => tell(w.gone), () => setFailed(true));', 'drop.mutate(id)')).toEqual([]);
    expect(page('const save = useSave();', 'save.mutate(id, { onError: setWhy })')).toEqual([]);
    expect(page('const { outgoing } = client;', 'outgoing.reopen.mutate(id)')).toEqual([]);
  });

  const read = (file: string) => readFileSync(path.join(SRC, file), 'utf8');

  it('is said on every page', () => {
    const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file));
    const found = files.flatMap((file) => unsaid(read(file)).map((change) => `${file} ${change}`));
    expect(found.filter((press) => !(press in ELSEWHERE) && !(press in QUIET))).toEqual([]);
    expect(Object.keys(ELSEWHERE).filter((press) => !found.includes(press))).toEqual([]);
  }, 60_000);

  it.each(Object.entries(ELSEWHERE))('%s is read in %s', (_, where) => {
    const [file, change] = where.split(' ') as [string, string];
    expect([...saidIn(parsed(read(file)))]).toContain(change);
  });
});
