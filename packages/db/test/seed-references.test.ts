import { describe, expect, it } from 'vitest';
import { ANNEX, CONTRACT } from '../seed/contract';
import { TASKS } from '../seed/plan';

/**
 * The demo plan's task notes name the contract clause they come from ("Clause 5.1: …"). Each one
 * must name a clause the demo contract has, and the numbers and dates the note gives must be the
 * ones that clause states, so the demo never cites a clause for something it does not say.
 */

const NUMBER = /\b(?:\d+(?:\.\d+)?%|\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{4})?|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|forty-five)\b/gi;

/** Splits a note into the part each reference covers: from the reference to the next one. */
function references(note: string): { ref: string; annex: boolean; said: string }[] {
  const marks = [...note.matchAll(/\b(Clause|clause|Annex B)\s*(?:\((B\.\d+)\)|(\d+\.\d+)|,\s*(M\d))?/g)];
  return marks.map((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1]!.index : note.length;
    const annex = m[1] === 'Annex B';
    return { ref: m[2] ?? m[3] ?? m[4] ?? '', annex, said: note.slice(m.index + m[0].length, end) };
  });
}

function sourceText(ref: string, annex: boolean): string | null {
  if (!annex) return CONTRACT.find((c) => c.clauseRef === ref)?.text ?? null;
  if (ref.startsWith('B.')) return ANNEX.find((c) => c.clauseRef === ref)?.text ?? null;
  if (ref.startsWith('M')) return ANNEX.find((c) => new RegExp(`\\b${ref}\\b`).test(c.text))?.text ?? null;
  return ANNEX.map((c) => c.text).join(' ');
}

describe('demo plan notes and the demo contract', () => {
  const cited = TASKS.filter((t) => t.notes && /\b(Clause|clause|Annex B)\b/.test(t.notes));

  it('cites clauses in at least the milestones and the client’s tasks', () => {
    expect(cited.length).toBeGreaterThanOrEqual(8);
  });

  for (const task of cited) {
    it(`“${task.name}” cites clauses that say what its note says`, () => {
      for (const { ref, annex, said } of references(task.notes!)) {
        const text = sourceText(ref, annex);
        expect(text, `${annex ? 'Annex B' : 'Clause'} ${ref} exists`).not.toBeNull();
        for (const n of said.match(NUMBER) ?? []) {
          expect(text!.toLowerCase(), `${annex ? 'Annex B' : 'Clause'} ${ref} states “${n}”`).toContain(n.toLowerCase());
        }
      }
    });
  }
});
