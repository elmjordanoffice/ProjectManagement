/**
 * A tile, a page of tiles and a pane of glass give the parts in them colours of their own (`OnTile`, `OnGlass`). A page that
 * opens one reads its own look outside it, so a colour it takes from there and paints inside is the page's: in dark, a black
 * patch on a tile. This finds each such colour. What paints in a tile is a part of its own, or a `Ground`, which reads the look
 * where it stands.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { rolesFor, rolesOnTile, type Roles } from '@almodeer/tokens';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

type Kind = 'tile' | 'lead' | 'glass';
/** The roles that are another colour there than on the page, in either look and with more contrast. */
const differ = (there: (appearance: 'light' | 'dark', firm: boolean) => Roles): ReadonlySet<string> =>
  new Set((['light', 'dark'] as const).flatMap((appearance) => [false, true].flatMap((firm) => {
    const [page, inside] = [rolesFor(appearance, firm), there(appearance, firm)];
    return (Object.keys(page) as (keyof Roles)[]).filter((role) => page[role] !== inside[role]);
  })));
const OTHER: Record<Kind, ReadonlySet<string>> = {
  tile: differ((appearance, firm) => rolesOnTile(appearance, 'plain', firm)),
  lead: differ((appearance, firm) => rolesOnTile(appearance, 'lead', firm)),
  glass: differ((appearance, firm) => rolesFor(appearance, firm, 'panel')),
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

interface Part {
  file: string;
  name: string;
  exported: boolean;
  code: ts.Node;
  /** What it draws, and what each of those is given. */
  draws: { tag: string; opening: ts.JsxOpeningLikeElement; inside: readonly ts.Node[]; /** What the part itself was given to hold. */ handsOn: boolean }[];
}

const isElement = (node: ts.Node): node is ts.JsxElement | ts.JsxSelfClosingElement => ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node);
const drawn = (code: ts.Node): Part['draws'] =>
  all(code, isElement).map((one) => {
    const opening = ts.isJsxElement(one) ? one.openingElement : one;
    const inside = ts.isJsxElement(one) ? one.children : [];
    const handsOn = inside.some((held) => /\bchildren\b|\{\.\.\.(props|rest)\}/.test(held.getText())) || opening.attributes.properties.some((p) => ts.isJsxSpreadAttribute(p) && /^(props|rest)$/.test(p.expression.getText()));
    return { tag: opening.tagName.getText(), opening, inside, handsOn };
  });

function partsOf(file: string, text: string): Part[] {
  const part = (name: string, code: ts.Node, at: ts.HasModifiers): Part => ({ file, name, exported: !!ts.getModifiers(at)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword), code, draws: drawn(code) });
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX).statements.flatMap((one) => {
    if (ts.isFunctionDeclaration(one) && one.name) return [part(one.name.text, one, one)];
    return ts.isVariableStatement(one) ? one.declarationList.declarations.flatMap((d) => (d.initializer ? [part(d.name.getText(), d.initializer, one)] : [])) : [];
  });
}

/** The parts that lay a ground of their own under what they are given: the three that do it themselves, and every part that hands its content on to one. */
function grounds(parts: readonly Part[]): (from: Part, tag: string) => Kind | undefined {
  const opens = new Map<Part, Kind>();
  const named = new Map<string, Part[]>();
  for (const part of parts) named.set(part.name, [...(named.get(part.name) ?? []), part]);
  const kindOf = (from: Part, tag: string): Kind | undefined => {
    if (tag === 'OnTile') return 'tile';
    if (tag === 'OnGlass') return 'glass';
    const of = named.get(tag) ?? [];
    const own = of.find((p) => p.file === from.file);
    return own ? opens.get(own) : of.filter((p) => p.exported).map((p) => opens.get(p)).find(Boolean);
  };
  for (let more = true; more; ) {
    more = false;
    for (const part of parts) {
      if (opens.has(part) || !/^[A-Z]/.test(part.name)) continue;
      const to = part.draws.find(({ tag, handsOn }) => handsOn && kindOf(part, tag));
      if (!to) continue;
      opens.set(part, kindOf(part, to.tag)!);
      more = true;
    }
  }
  return kindOf;
}

/** The colours that parts read outside a ground and paint on it: `Desk paints c.paper in Workbench`. */
export function outside(files: Readonly<Record<string, string>>): string[] {
  const parts = Object.entries(files).flatMap(([file, text]) => partsOf(file, text));
  const kindOf = grounds(parts);
  return parts.flatMap((part) => {
    if (!/\buseLook\(\)/.test(part.code.getText())) return [];
    const locals = new Map<string, ts.Node>();
    for (const one of all(part.code, ts.isVariableDeclaration)) if (one.initializer && ts.isIdentifier(one.name)) locals.set(one.name.text, one.initializer);
    /** The roles in some code, and in what it names of the part's own: `{list}` stands in the tile, wherever it was put together. */
    const roles = (code: ts.Node, seen: Set<string>): string[] => [
      ...all(code, ts.isPropertyAccessExpression).filter((p) => /^(c|look\.c)$/.test(p.expression.getText())).map((p) => p.name.text),
      ...all(code, ts.isIdentifier).flatMap((name) => {
        const from = locals.get(name.text);
        if (!from || seen.has(name.text) || ts.isJsxAttribute(name.parent) || (ts.isPropertyAccessExpression(name.parent) && name.parent.name === name)) return [];
        seen.add(name.text);
        return roles(from, seen);
      }),
    ];
    const found = part.draws.flatMap(({ tag, opening, inside }) => {
      const kind = kindOf(part, tag);
      if (!kind) return [];
      const lead = opening.attributes.properties.some((p) => ts.isJsxAttribute(p) && p.name.getText() === 'tone' && /\blead\b/.test(p.initializer?.getText() ?? ''));
      // What opens a menu stands where the page is.
      const given = [...inside, ...opening.attributes.properties.filter((p) => !(ts.isJsxAttribute(p) && p.name.getText() === 'button'))];
      const seen = new Set<string>();
      return given.flatMap((one) => roles(one, seen)).filter((role) => OTHER[lead ? 'lead' : kind].has(role)).map((role) => `${part.file} ${part.name} paints c.${role} in ${tag}`);
    });
    return [...new Set(found)];
  });
}

describe('a colour read outside a tile', () => {
  const kit = { 'Tiles.tsx': 'export function ToolTile({ children }) { return <OnTile tone="plain">{children}</OnTile>; }\nexport function Bench(props) { return <ToolTile {...props} />; }', 'Glass.tsx': 'export function Panel({ button, children }) { return <>{button()}<OnGlass kind="panel">{children}</OnGlass></>; }' };
  const page = (before: string, drawn: string) => outside({ ...kit, 'Page.tsx': `function Page() {\nconst { c } = useLook();\n${before}\nreturn ${drawn};\n}` });

  it('is found where it is painted inside one, there or by a name', () => {
    expect(page('', '<Bench><View style={{ backgroundColor: c.paper }} /></Bench>')).toEqual(['Page.tsx Page paints c.paper in Bench']);
    expect(page('const head = <View style={{ borderColor: c.hair }} />;', '<Bench>{head}</Bench>')).toEqual(['Page.tsx Page paints c.hair in Bench']);
    expect(page('', '<Panel><View style={{ borderColor: c.control }} /></Panel>')).toEqual(['Page.tsx Page paints c.control in Panel']);
    expect(page('', '<OnTile tone="lead"><Icon color={c.ink} /></OnTile>')).toEqual(['Page.tsx Page paints c.ink in OnTile']);
  });

  it('is right on the page itself, where the two are one colour, and in a part that reads its look in the tile', () => {
    expect(page('', '<View style={{ backgroundColor: c.paper }}><Bench /></View>')).toEqual([]);
    expect(page('', '<Bench><Icon color={c.ink} /></Bench>')).toEqual([]);
    expect(page('', '<Panel button={() => <Icon color={c.mute} />}>{words}</Panel>')).toEqual([]);
    expect(outside({ ...kit, 'Page.tsx': 'function Page() { const { layout } = useLook(); return <Bench><Head /></Bench>; }\nfunction Head() { const { c } = useLook(); return <View style={{ backgroundColor: c.paper }} />; }' })).toEqual([]);
  });

  it('is painted on none', () => {
    const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx') && !file.includes('.test.'));
    expect(outside(Object.fromEntries(files.map((file) => [file, readFileSync(path.join(SRC, file), 'utf8')])))).toEqual([]);
  }, 60_000);
});
