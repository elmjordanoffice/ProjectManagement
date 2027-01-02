import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ar, en, refusalWords, unfitWords } from './index';

const server = join(import.meta.dirname, '../../../apps/server/src');
const filesIn = (dir: string, ending: string): string[] => readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith(ending)).map((f) => join(dir, f));
const read = (file: string) => readFileSync(file, 'utf8');
const quoted = (text: string): string[] => [...text.matchAll(/'([a-z][a-zA-Z]+)'/g)].map((found) => found[1]!);

/** Said in the same words on every page: the record isn't there, or isn't the reader's. And what is no refusal: a fault of ours, and a server that is busy just now. */
const SAID_EVERYWHERE = new Set(['notFound', 'notAllowed', 'internal', 'busy']);
/** What is compared on the lines that name a refusal: a message's state, an item's kind, a date's format. */
const NO_REFUSALS = new Set(['approved', 'draft', 'en', 'item', 'realised', 'refused', 'sent', 'up']);
/** Of something that no page offers, or offers no more by now. What the page shows is out of date then, and it says so (`refusals.since`). */
const OFFERED_NOWHERE = new Set([
  'badCadence', 'badKind', 'badPlacement', 'badPlan', 'badRecipients', 'badRoles', 'conversionDiffers', 'itemsChanged', 'notAFile', 'notAParty', 'notAScan',
  'notAnItem', 'notListable', 'notOurSide', 'organisationRequired', 'projectAndRoleTogether', 'replacedByVersion', 'unknownBlock', 'unknownEntry', 'unknownEvidence',
  'unknownOption', 'unknownOutcome', 'unknownParty', 'unknownSubject',
]);

/** Every word that the server refuses a change with: where it throws one, and those of the database that it passes on. */
function refusals(): string[] {
  const words = new Set<string>();
  for (const file of filesIn(server, '.ts').filter((f) => !f.endsWith('.test.ts'))) {
    const text = read(file);
    for (const [, thrown] of text.matchAll(/new TRPCError\(\{[^\n]*?message: ([^\n]*)/g)) quoted(thrown!).forEach((word) => words.add(word));
    for (const [, thrown] of text.matchAll(/(?<![\w.])(?:bad|refuse|conflict)\(([^)\n]*)\)/g)) quoted(thrown!).forEach((word) => words.add(word));
  }
  const passedOn = read(join(server, 'trpc.ts'));
  const named = passedOn.slice(passedOn.indexOf('NAMED_REFUSALS'), passedOn.indexOf('/** Maps database refusals'));
  quoted(named.replace(/\/\/[^\n]*/g, '')).forEach((word) => words.add(word));
  return [...words].filter((word) => !SAID_EVERYWHERE.has(word) && !NO_REFUSALS.has(word)).sort();
}

const TRIES_AGAIN = { en: /try again\.$/i, ar: /(?:المحاولة مرة أخرى|حاول مرة أخرى|إعادة المحاولة)\.$/ };

describe('why the server refused', () => {
  const words = refusals();

  it('is said for every word it refuses with, in both languages', () => {
    expect(words.length).toBeGreaterThan(200);
    const unsaid = words.filter((word) => !refusalWords(en, word) || !refusalWords(ar, word));
    expect(unsaid).toEqual([...OFFERED_NOWHERE].sort());
  });

  it('asks nobody to try again what would be refused again, and leaves no blank in its words', () => {
    for (const word of words.filter((one) => !OFFERED_NOWHERE.has(one))) {
      for (const [m, tries] of [[en, TRIES_AGAIN.en], [ar, TRIES_AGAIN.ar]] as const) {
        const said = refusalWords(m, word)!;
        expect(said, word).not.toMatch(tries);
        expect(said, word).not.toMatch(/\{\w+\}/);
      }
    }
  });

  it('is undefined for a word nobody wrote a sentence for, and for the names that the areas keep their own last words under', () => {
    for (const word of ['aWordNobodyWroteFor', 'generic', 'failed', 'toString']) expect(refusalWords(en, word)).toBeUndefined();
  });
});

describe('what didn’t fit its field', () => {
  it.each([
    [{ code: 'too_big', origin: 'string', maximum: 300 }, 'It’s too long. Shorten it to 300 characters, and save again.'],
    [{ code: 'too_big', origin: 'string', maximum: 4000 }, 'It’s too long. Shorten it to 4,000 characters, and save again.'],
    [{ code: 'too_small', origin: 'string', minimum: 1 }, en.refusals.unfit.empty],
    [{ code: 'too_small', origin: 'string', minimum: 10 }, 'It’s too short. Write at least 10 characters, and save again.'],
    [{ code: 'too_big', origin: 'array', maximum: 20 }, 'That is too many at once. It takes 20 at most.'],
    [{ code: 'too_big', origin: 'number', maximum: 100 }, 'That number is too large. It can be 100 at most.'],
    [{ code: 'too_small', origin: 'number', minimum: 0 }, 'That number is too small. It can be no less than 0.'],
    [{ code: 'invalid_format', format: 'date' }, en.refusals.unfit.day],
    [{ code: 'invalid_format', format: 'email' }, en.refusals.unfit.address],
    [{ code: 'custom', message: 'finishBeforeStart' }, en.refusals.why.finishBeforeStart],
    [{ code: 'invalid_type' }, en.refusals.unfit.other],
  ])('%o', (issue, words) => {
    expect(unfitWords(en, issue)).toBe(words);
    expect(unfitWords(ar, issue)).toBeTruthy();
  });

  it('has no words of its own for an id that names nothing', () => {
    expect(unfitWords(en, { code: 'invalid_format', format: 'uuid' })).toBeUndefined();
  });
});
