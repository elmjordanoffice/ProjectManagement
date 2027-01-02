/**
 * Where several buttons with the same words stand on a page, each is named by more than its words: "Take it out: Budget".
 * What is seen on it is in its name as it is written, since whoever speaks to the page says what they see. A message whose key
 * ends in "Said", or on People in "Of", is the name of the button whose words stand beside it, under the same key without that ending.
 */
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { allFiles } from './test/allStrings';

const text = (of: ts.ObjectLiteralElementLike | undefined): string | null => (of && ts.isPropertyAssignment(of) && ts.isStringLiteral(of.initializer) ? of.initializer.text : null);

/** What is said of a drawing, and of what a key does: nobody presses these. */
const NO_BUTTON = ['costSaid', 'oneSaid', 'enterSaid'];

/** Every button's words with its name, in both languages. */
function buttons(): { at: string; seen: string; said: string }[] {
  const found: { at: string; seen: string; said: string }[] = [];
  for (const { file, text: source } of allFiles().filter((one) => one.file.startsWith('packages/i18n/'))) {
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    const ends = file.endsWith('/teamPageWords.ts') ? /(Said|Of)$/ : /Said$/;
    const read = (node: ts.Node): void => {
      if (ts.isObjectLiteralExpression(node)) {
        const by = new Map(node.properties.flatMap((one) => (one.name && ts.isIdentifier(one.name) ? [[one.name.text, one] as const] : [])));
        for (const [key, one] of by) {
          const seen = text(by.get(key.replace(ends, '')));
          const said = text(one);
          if (ends.test(key) && !NO_BUTTON.includes(key) && seen && said) found.push({ at: `${file}:${tree.getLineAndCharacterOfPosition(one.getStart()).line + 1}`, seen, said });
        }
      }
      ts.forEachChild(node, read);
    };
    read(tree);
  }
  return found;
}

describe('a button’s name', () => {
  it('holds the words that are seen on it', () => {
    const all = buttons();
    expect(all.length).toBeGreaterThan(40);
    expect(all.filter(({ seen, said }) => !said.toLowerCase().includes(seen.toLowerCase()))).toEqual([]);
  });
});
