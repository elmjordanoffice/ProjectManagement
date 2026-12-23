import { describe, expect, it } from 'vitest';
import { parted } from './match';

/** The pieces as one line, what was searched between brackets. */
const line = (text: string, words: string, room?: number) => parted(text, words, room).map((piece) => (piece.on ? `[${piece.words}]` : piece.words)).join('');

describe('a name or a passage, parted at what was searched', () => {
  it('gives the words as the name has them, with what stands round them', () => {
    expect(line('Bayan Hosting', 'hosting')).toBe('Bayan [Hosting]');
    expect(line('اعتماد بيئة الاستضافة', 'بيئة')).toBe('اعتماد [بيئة] الاستضافة');
  });

  it('marks every place, in whatever form the word stands there', () => {
    expect(line('The production environment will be hosted by Bayan Hosting', 'hosting')).toBe('The production environment will be [hosted] by Bayan [Hosting]');
  });

  it('gives the whole text where it doesn’t hold them, and for an empty field', () => {
    expect(line('Rami Aoun', 'hosting')).toBe('Rami Aoun');
    expect(line('Rami Aoun', '  ')).toBe('Rami Aoun');
  });

  const long = 'The Supplier shall deliver the services described in this Annex on the dates set out in B.2, and the production environment will be hosted by Bayan Hosting in its Riyadh data centre at the cost of the Supplier until final acceptance.';

  it('starts a long passage a few words ahead of the first match, so that it is seen, and cuts it between words', () => {
    const cut = line(long, 'hosted', 96);
    expect(cut).toMatch(/^….{0,40}\[hosted\] by Bayan \[Hosting\].*…$/);
    const plain = cut.replaceAll(/[…[\]]/g, '');
    expect(long).toContain(` ${plain} `);
  });

  it('cuts one that doesn’t hold them at its end', () => {
    expect(line(long, 'budget', 96)).toBe('The Supplier shall deliver the services described in this Annex on the dates set out in B.2, and…');
  });

  it('leaves a short one whole', () => {
    expect(line('The Supplier may use a hosting subcontractor.', 'hosting', 96)).toBe('The Supplier may use a [hosting] subcontractor.');
  });
});
