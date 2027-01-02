/**
 * A small XML reader for the parts of Office files that keeps where each element and text sits in
 * the source, so a template can be filled by replacing exact ranges and leaving every other byte as
 * the word processor wrote it: namespaces, unknown extensions and formatting survive untouched.
 * It reads what Office writes: a declaration, elements with quoted attributes, text, character
 * references, CDATA, comments and processing instructions. No DTD is read and no entity expanded
 * beyond the five predefined ones and numeric references.
 */

export interface XmlText {
  kind: 'text';
  /** The decoded text. */
  text: string;
  start: number;
  end: number;
  parent: XmlElement;
}

export interface XmlElement {
  kind: 'element';
  /** The qualified name as written ("w:t"). */
  name: string;
  attrs: Record<string, string>;
  /** The element from `<` to the end of its closing tag. */
  start: number;
  end: number;
  /** Where its content starts and ends; equal for an empty element. */
  inner: { start: number; end: number };
  children: XmlNode[];
  parent: XmlElement | null;
}

export type XmlNode = XmlElement | XmlText;

const PREDEFINED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

export function decodeXml(raw: string): string {
  return raw.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (_, ref: string) => {
    if (ref.startsWith('#x')) return String.fromCodePoint(parseInt(ref.slice(2), 16));
    if (ref.startsWith('#')) return String.fromCodePoint(parseInt(ref.slice(1), 10));
    return PREDEFINED[ref]!;
  });
}

/** Text and attribute values for XML; control characters other than tab and line breaks are not allowed in XML at all. */
export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

const NAME = /[^\s/>=]+/y;

function readAttrs(xml: string, from: number, to: number): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /(?<![^\s="'])([^\s="']+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  const body = xml.slice(from, to);
  for (const m of body.matchAll(re)) attrs[m[1]!] = decodeXml(m[3] ?? m[4] ?? '');
  return attrs;
}

/** The end of a tag that starts at `at` (`<`), skipping `>` inside quoted values. */
function tagEnd(xml: string, at: number): number {
  let quote: string | null = null;
  for (let i = at + 1; i < xml.length; i++) {
    const ch = xml[i]!;
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '>') return i;
  }
  throw new Error('Unclosed tag');
}

/** Reads a part into its root element. Throws on markup it cannot read. */
export function parseXml(xml: string): XmlElement {
  const top: XmlElement = { kind: 'element', name: '#document', attrs: {}, start: 0, end: xml.length, inner: { start: 0, end: xml.length }, children: [], parent: null };
  let current = top;
  let i = 0;
  const addText = (start: number, end: number, raw: string) => {
    if (end > start && current !== top) current.children.push({ kind: 'text', text: raw, start, end, parent: current });
  };
  while (i < xml.length) {
    const lt = xml.indexOf('<', i);
    if (lt < 0) {
      addText(i, xml.length, decodeXml(xml.slice(i)));
      break;
    }
    if (lt > i) addText(i, lt, decodeXml(xml.slice(i, lt)));
    if (xml.startsWith('<!--', lt)) {
      const close = xml.indexOf('-->', lt + 4);
      if (close < 0) throw new Error('Unclosed comment');
      i = close + 3;
    } else if (xml.startsWith('<![CDATA[', lt)) {
      const close = xml.indexOf(']]>', lt + 9);
      if (close < 0) throw new Error('Unclosed CDATA');
      addText(lt, close + 3, xml.slice(lt + 9, close));
      i = close + 3;
    } else if (xml.startsWith('<?', lt)) {
      const close = xml.indexOf('?>', lt + 2);
      if (close < 0) throw new Error('Unclosed processing instruction');
      i = close + 2;
    } else if (xml.startsWith('<!', lt)) {
      i = tagEnd(xml, lt) + 1;
    } else if (xml[lt + 1] === '/') {
      const end = tagEnd(xml, lt);
      const name = xml.slice(lt + 2, end).trim();
      if (name !== current.name) throw new Error(`Closing </${name}> does not match <${current.name}>`);
      current.inner.end = lt;
      current.end = end + 1;
      current = current.parent!;
      i = end + 1;
    } else {
      const end = tagEnd(xml, lt);
      NAME.lastIndex = lt + 1;
      const name = NAME.exec(xml)?.[0];
      if (!name) throw new Error('A tag with no name');
      const selfClosing = xml[end - 1] === '/';
      const element: XmlElement = {
        kind: 'element',
        name,
        attrs: readAttrs(xml, lt + 1 + name.length, selfClosing ? end - 1 : end),
        start: lt,
        end: end + 1,
        inner: { start: end + 1, end: end + 1 },
        children: [],
        parent: current,
      };
      current.children.push(element);
      if (!selfClosing) current = element;
      i = end + 1;
    }
  }
  if (current !== top) throw new Error(`Unclosed <${current.name}>`);
  const root = top.children.find((c): c is XmlElement => c.kind === 'element');
  if (!root) throw new Error('No root element');
  root.parent = null;
  return root;
}

export function childElements(el: XmlElement, name?: string): XmlElement[] {
  return el.children.filter((c): c is XmlElement => c.kind === 'element' && (name === undefined || c.name === name));
}

export function firstChild(el: XmlElement | undefined | null, name: string): XmlElement | undefined {
  return el ? childElements(el, name)[0] : undefined;
}

/** Every element of that name under `el`, in document order. */
export function descendants(el: XmlElement, name: string): XmlElement[] {
  const out: XmlElement[] = [];
  const walk = (e: XmlElement) => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (c.name === name) out.push(c);
      walk(c);
    }
  };
  walk(el);
  return out;
}

/** The nearest enclosing element of that name, or null. */
export function ancestor(node: XmlNode, name: string): XmlElement | null {
  let p = node.parent;
  while (p) {
    if (p.name === name) return p;
    p = p.parent;
  }
  return null;
}

/** All the text inside an element. */
export function textContent(el: XmlElement): string {
  return el.children.map((c) => (c.kind === 'text' ? c.text : textContent(c))).join('');
}

export interface XmlEdit {
  start: number;
  end: number;
  text: string;
}

/** Applies replacements to the source, each over its own range; ranges must not overlap. */
export function applyEdits(xml: string, edits: readonly XmlEdit[]): string {
  const sorted = [...edits].sort((a, b) => a.start - b.start || a.end - b.end);
  let out = '';
  let at = 0;
  for (const e of sorted) {
    if (e.start < at) throw new Error('Overlapping edits');
    out += xml.slice(at, e.start) + e.text;
    at = e.end;
  }
  return out + xml.slice(at);
}

/** The source of an element. */
export const sourceOf = (xml: string, el: XmlElement) => xml.slice(el.start, el.end);

/** The opening tag of an element as written (the whole element when it is empty), and its content as written. */
export const openTagOf = (xml: string, el: XmlElement) => xml.slice(el.start, el.inner.start);
export const innerOf = (xml: string, el: XmlElement) => xml.slice(el.inner.start, el.inner.end);
