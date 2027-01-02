import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import letters from '../../assets/letters/letters.json';

const ROOT = path.resolve(import.meta.dirname, '../../../..');
const FILES = path.join(ROOT, 'apps/app/assets/letters');
const CARRIED = path.join(ROOT, 'apps/app/node_modules/@expo-google-fonts');

type Tables = (tag: string) => Buffer;

/** The tables of a .ttf file, as the apps carry it. */
function carried(file: string): Tables {
  const all = readFileSync(file);
  const at = new Map(Array.from({ length: all.readUInt16BE(4) }, (_, i) => 12 + 16 * i).map((from) => [all.toString('latin1', from, from + 4), all.subarray(all.readUInt32BE(from + 8), all.readUInt32BE(from + 8) + all.readUInt32BE(from + 12))]));
  return (tag) => at.get(tag)!;
}

/** The tables of a .woff2 file (https://www.w3.org/TR/WOFF2): a list of them, then all of them packed as one. */
function packed(file: string): Tables {
  const all = readFileSync(file);
  // The first of the names the format knows by number; the others are not read here.
  const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB'];
  let at = 48;
  const number = () => {
    let sum = 0;
    for (;;) {
      const byte = all[at++]!;
      sum = sum * 128 + (byte & 127);
      if (byte < 128) return sum;
    }
  };
  let from = 0;
  const places = Array.from({ length: all.readUInt16BE(12) }, () => {
    const kind = all[at++]!;
    const tag = (kind & 63) === 63 ? all.toString('latin1', at, (at += 4)) : KNOWN[kind & 63]!;
    const whole = number();
    // The outlines and where each starts are written another way, unless they say they are not; the rest only if they say so.
    const long = (tag === 'glyf' || tag === 'loca') === (kind >> 6 === 0) ? number() : whole;
    from += long;
    return [tag, from - long, from] as const;
  });
  const open = brotliDecompressSync(all.subarray(at, at + all.readUInt32BE(20)));
  return (tag) => {
    const [, start, end] = places.find((one) => one[0] === tag)!;
    return open.subarray(start, end);
  };
}

/** Every letter a face can draw. */
function drawnBy(tables: Tables): Set<number> {
  const cmap = tables('cmap');
  const all = new Set<number>();
  for (let i = 0; i < cmap.readUInt16BE(2); i += 1) {
    const at = cmap.readUInt32BE(4 + 8 * i + 4);
    const kind = cmap.readUInt16BE(at);
    if (kind === 12) {
      for (let g = 0; g < cmap.readUInt32BE(at + 12); g += 1) for (let c = cmap.readUInt32BE(at + 16 + 12 * g); c <= cmap.readUInt32BE(at + 20 + 12 * g); c += 1) all.add(c);
    } else if (kind === 4) {
      const twice = cmap.readUInt16BE(at + 6);
      for (let s = 0; s < twice; s += 2) {
        const [last, first, shift, way] = [14, 16 + twice, 16 + 2 * twice, 16 + 3 * twice].map((o) => cmap.readUInt16BE(at + o + s)) as [number, number, number, number];
        for (let c = first; c <= last && c < 0xffff; c += 1) {
          const glyph = way ? cmap.readUInt16BE(at + 16 + 3 * twice + s + way + 2 * (c - first)) : c + shift;
          if (glyph & 0xffff) all.add(c);
        }
      }
    }
  }
  return all;
}

/** What a face can do with its letters: figures of one width, a zero that isn't an O. */
function doneBy(tables: Tables): string[] {
  const gsub = tables('GSUB');
  const list = gsub.readUInt16BE(6);
  return [...new Set(Array.from({ length: gsub.readUInt16BE(list) }, (_, i) => gsub.toString('latin1', list + 2 + 6 * i, list + 6 + 6 * i)))].sort();
}

const within = (ranges: readonly string[]) => {
  const all = ranges.map((one) => one.slice(2).split('-').map((x) => parseInt(x, 16))).map(([first, last]) => [first!, last ?? first!] as const);
  return (c: number) => all.some(([first, last]) => c >= first && c <= last);
};

const PLAIN = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));

/** Adds every letter in the words that code writes, each with a file it is in. What a pattern looks for is not a word. */
function writtenIn(folder: string, all: Map<string, string>) {
  for (const name of readdirSync(path.join(ROOT, folder), { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(name) || /\.test\.|\.d\.ts$/.test(name)) continue;
    const file = path.join(folder, name);
    const code = readFileSync(path.join(ROOT, file), 'utf8');
    // Most files hold nothing beyond the plain letters.
    if (!/[^\0-~]|\\u/.test(code)) continue;
    const look = (node: ts.Node) => {
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node) || ts.isJsxText(node)) for (const letter of node.text) if (!all.has(letter)) all.set(letter, file);
      ts.forEachChild(node, look);
    };
    look(ts.createSourceFile(file, code, ts.ScriptTarget.Latest, false, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  }
}

const inter = ['300Light', '400Regular', '500Medium', '600SemiBold'].map((weight) => ({ weight, from: carried(`${CARRIED}/inter/${weight}/Inter_${weight}.ttf`), to: packed(`${FILES}/Inter_${weight}.woff2`) }));
const plex = ['400Regular', '500Medium', '600SemiBold'].map((weight) => ({ weight, from: carried(`${CARRIED}/ibm-plex-sans-arabic/${weight}/IBMPlexSansArabic_${weight}.ttf`), to: packed(`${FILES}/IBMPlexSansArabic_${weight}.woff2`) }));
const version = (tables: Tables) => tables('head').readUInt32BE(4);

describe('the letters a browser gets', () => {
  it('are those of the faces the apps carry, of the same version', () => {
    for (const { from, to } of [...inter, ...plex]) expect(version(to)).toBe(version(from));
    for (const { from, to } of plex) expect([...drawnBy(to)]).toEqual([...drawnBy(from)]);
    for (const { from, to } of inter) {
      const asked = within(letters.Inter);
      expect([...drawnBy(to)]).toEqual([...drawnBy(from)].filter(asked));
      // Figures of one width, and all else it could do but one: loose accents aren't in it. A browser joins one to its letter itself.
      expect(doneBy(to)).toEqual(doneBy(from).filter((one) => one !== 'ccmp'));
      expect(doneBy(to)).toContain('tnum');
    }
  });

  it('are asked for by what they hold, and not by a letter neither face has', () => {
    // A number is drawn by Inter on an Arabic page too, in a sentence as in a figure, so the Arabic face isn't asked for one.
    for (const { to } of plex) expect(String.fromCodePoint(...[...drawnBy(to)].filter((c) => !within(letters.IBMPlexSansArabic)(c)))).toBe('%,0123456789');
    for (const other of ['Ж', 'α', 'א', '日', '😀']) for (const ranges of Object.values(letters)) expect(within(ranges)(other.codePointAt(0)!), other).toBe(false);
  });

  const faces = [...inter, ...plex].map(({ to }) => drawnBy(to));
  const latin = inter.map(({ to }) => drawnBy(to));
  /** Those that say how a line runs and are never seen need no picture of their own. */
  const seen = (letter: string) => !/[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Zl}\p{Zp}]/u.test(letter);
  /** Neither face has ever had these, on any platform; the system's own draws them. */
  const NOT_THEIRS = new Set([
    // Jira's name for one of its buttons.
    '⋯',
  ]);

  it('have every letter the app writes, in each weight', { timeout: 30_000 }, () => {
    const written = new Map(PLAIN.map((letter) => [letter, 'anywhere']));
    for (const folder of ['packages/i18n/src', 'packages/charts/src', 'apps/app/src', 'apps/app/app']) writtenIn(folder, written);
    for (const letter of 'ض،’⌘') expect(written.has(letter), letter).toBe(true);
    const missing = [...written].filter(([letter]) => {
      const c = letter.codePointAt(0)!;
      // One of the two has it in every weight: Plex for Arabic, and otherwise Inter, whose figures stand alone.
      return seen(letter) && !NOT_THEIRS.has(letter) && !latin.every((face) => face.has(c)) && !(/\p{Script_Extensions=Arabic}/u.test(letter) && faces.slice(inter.length).every((face) => face.has(c)));
    });
    expect(missing.map(([letter, file]) => `${letter} U+${letter.codePointAt(0)!.toString(16).toUpperCase()} ${file}`)).toEqual([]);
  });

  it('have every currency’s sign that the apps’ faces have', () => {
    const whole = [...inter, ...plex].map(({ from }) => drawnBy(from));
    for (const locale of ['en', 'ar']) {
      for (const currency of Intl.supportedValuesOf('currency')) {
        for (const currencyDisplay of ['symbol', 'narrowSymbol', 'code'] as const) {
          const written = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay, numberingSystem: 'latn' }).format(-1234.5);
          expect([...written].filter((letter) => /\p{Sc}/u.test(letter) && whole.some((face) => face.has(letter.codePointAt(0)!)) && !faces.some((face) => face.has(letter.codePointAt(0)!))), `${currency} in ${written}`).toEqual([]);
        }
      }
    }
  });

  it('have the letters of names from the neighbours of English', () => {
    for (const letter of 'şğıİőűčřžłńśżđðþåøæœßñçéèêëàâîïôûùüÿăîșțāēīōū') for (const face of latin) expect(face.has(letter.codePointAt(0)!), letter).toBe(true);
  });
});
