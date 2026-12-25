import { describe, expect, it } from 'vitest';
import { nameFrom, withFile } from './picked';

const empty = { title: '', named: '', kind: 'correspondence', lifecycle: 'received', kindChosen: false, stateChosen: false } as const;

describe('a file that is there a while after it was chosen', () => {
  it('names itself where nobody did, and gives way to the next one', () => {
    const one = withFile(empty, 'en-04_marketing 1.docx');
    expect(one).toMatchObject({ title: 'en-04 marketing 1', named: 'en-04 marketing 1' });
    expect(withFile(one, 'hosting.pdf')).toMatchObject({ title: 'hosting', named: 'hosting' });
  });

  it('leaves the name that was typed meanwhile', () => {
    expect(withFile({ ...empty, title: 'Marketing services agreement' }, 'en-04-marketing-1.docx')).toMatchObject({ title: 'Marketing services agreement', named: 'en-04-marketing-1' });
  });

  it('is a photo that was received where it is a picture and nobody said otherwise', () => {
    expect(withFile(empty, 'rack.JPG')).toMatchObject({ kind: 'photo', lifecycle: 'received' });
    expect(withFile(empty, 'rack.pdf')).toMatchObject({ kind: 'correspondence', lifecycle: 'received' });
  });

  it('leaves the kind and the state that were chosen meanwhile', () => {
    expect(withFile({ ...empty, kind: 'drawing', lifecycle: 'draft', kindChosen: true }, 'floor.png')).toMatchObject({ kind: 'drawing', lifecycle: 'draft' });
    // Also where it is the one the panel began with.
    expect(withFile({ ...empty, kindChosen: true }, 'letter.png')).toMatchObject({ kind: 'correspondence' });
    expect(withFile({ ...empty, lifecycle: 'approved', stateChosen: true }, 'letter.png')).toMatchObject({ kind: 'photo', lifecycle: 'approved' });
  });
});

it('a file is called by its name alone, whatever folder it came with', () => {
  expect(nameFrom('C:\\papers\\Letter_of  award.v2.pdf')).toBe('Letter of award.v2');
});
