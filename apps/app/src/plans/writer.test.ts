import { describe, expect, it, vi } from 'vitest';
import type { ListSection, SectionValue } from '@almodeer/domain';
import { planWriter, type PlanAt } from './writer';

const list = (...texts: string[]): ListSection => ({ block: 'list', items: texts.map((text, i) => ({ id: `i${i}`, text, origin: 'deputy', refs: [], why: null, check: null })) });
const said = (value: SectionValue | undefined) => (value?.block === 'list' ? value.items.map((i) => i.text) : null);

/** A plan on a server that refuses a save made on an older version. */
function plan(start: Record<string, SectionValue>) {
  let at: PlanAt = { rowVersion: 1, sections: start };
  const saves: string[] = [];
  const onSaved = vi.fn();
  const writer = planWriter(
    {
      save: (section, value, rowVersion) => {
        if (rowVersion !== at.rowVersion) return Promise.reject(new Error('changed'));
        saves.push(section);
        at = { rowVersion: at.rowVersion + 1, sections: { ...at.sections, [section]: value } };
        return Promise.resolve(at.rowVersion);
      },
      load: () => Promise.resolve(at),
      changed: (error) => (error as Error).message === 'changed',
      onSaved,
    },
    20,
  );
  writer.read(at);
  return {
    writer,
    saves,
    onSaved,
    server: () => at,
    /** The co-manager saves a section. */
    other: (section: string, value: SectionValue) => {
      at = { rowVersion: at.rowVersion + 1, sections: { ...at.sections, [section]: value } };
    },
  };
}

describe('what is typed on a plan', () => {
  it('is saved once, a moment after the last letter, without the lines still empty', async () => {
    const p = plan({ risks: list('One') });
    p.writer.write('risks', list('One', 'T'));
    p.writer.write('risks', list('One', 'Two', ''));
    expect(p.saves).toEqual([]);
    await vi.waitFor(() => expect(p.saves).toEqual(['risks']));
    expect(said(p.server().sections.risks)).toEqual(['One', 'Two']);
    // The empty line is only on the page, and stays there while the plan is read again.
    p.writer.read(p.server());
    expect(said(p.writer.now().mine.risks)).toEqual(['One', 'Two', '']);
    p.writer.write('risks', list('One', 'Two'));
    p.writer.read(p.server());
    expect(p.writer.now().mine).toEqual({});
    expect(p.saves).toHaveLength(1);
    expect(p.onSaved).toHaveBeenCalledOnce();
  });

  it('keeps the space after a word while the sentence goes on', async () => {
    const p = plan({ risks: list('One') });
    p.writer.write('risks', list('One more '));
    await p.writer.flush();
    p.other('risks', list('One more'));
    p.writer.read(p.server());
    expect(said(p.writer.now().mine.risks)).toEqual(['One more ']);
  });

  it('goes through where someone else changed another section', async () => {
    const p = plan({ risks: list('One'), success: list('Used') });
    p.other('success', list('Used often'));
    p.writer.write('risks', list('One', 'Two'));
    await p.writer.flush();
    expect(p.writer.now()).toMatchObject({ failed: null, meanwhile: null, saving: false });
    expect(said(p.server().sections.risks)).toEqual(['One', 'Two']);
    expect(said(p.server().sections.success)).toEqual(['Used often']);
  });

  it('asks which stands where someone else changed the same section, and saves the rest meanwhile', async () => {
    const p = plan({ risks: list('One'), success: list('Used') });
    p.other('risks', list('One, by Hana'));
    p.writer.write('risks', list('One, by Layla'));
    p.writer.write('success', list('Used daily'));
    await p.writer.flush();
    expect(p.writer.now().meanwhile).toMatchObject({ section: 'risks' });
    expect(said(p.writer.now().meanwhile?.theirs)).toEqual(['One, by Hana']);
    expect(said(p.server().sections.success)).toEqual(['Used daily']);
    p.writer.keep('yours');
    await p.writer.flush();
    expect(said(p.server().sections.risks)).toEqual(['One, by Layla']);
    expect(p.writer.now().meanwhile).toBeNull();
  });

  it('takes the other’s words when the person says so', async () => {
    const p = plan({ risks: list('One') });
    p.other('risks', list('One, by Hana'));
    p.writer.write('risks', list('One, by Layla'));
    await p.writer.flush();
    p.writer.keep('theirs');
    expect(p.writer.now()).toMatchObject({ meanwhile: null, mine: {} });
    expect(p.writer.waits()).toBe(false);
    expect(said(p.server().sections.risks)).toEqual(['One, by Hana']);
  });

  it('keeps the words when a save fails, and tries again with the next letter', async () => {
    const p = plan({ risks: list('One') });
    let down = true;
    const writer = planWriter(
      { save: (_s, _v, row) => (down ? Promise.reject(new Error('no answer')) : Promise.resolve(row + 1)), load: () => Promise.resolve(p.server()), changed: () => false, onSaved: () => undefined },
      5,
    );
    writer.read(p.server());
    writer.write('risks', list('One', 'Two'));
    await writer.flush();
    expect(writer.now().failed).toBeInstanceOf(Error);
    expect(said(writer.now().mine.risks)).toEqual(['One', 'Two']);
    expect(writer.waits()).toBe(true);
    down = false;
    writer.write('risks', list('One', 'Two', 'Three'));
    await vi.waitFor(() => expect(writer.waits()).toBe(false));
    expect(writer.now().failed).toBeNull();
  });
});
