import { describe, expect, it } from 'vitest';
import { nameFrom, withFile } from './picked';

const BEGAN = 'correspondence';
const empty = { title: '', named: '', kind: BEGAN, lifecycle: 'received', kindChosen: false, stateChosen: false } as const;

describe('a file that is there a while after it was chosen', () => {
  it('names itself where nobody did, and gives way to the next one', () => {
    const one = withFile(empty, 'en-04_marketing 1.docx', BEGAN);
    expect(one).toMatchObject({ title: 'en-04 marketing 1', named: 'en-04 marketing 1' });
    expect(withFile(one, 'hosting.pdf', BEGAN)).toMatchObject({ title: 'hosting', named: 'hosting' });
  });

  it('leaves the name that was typed meanwhile', () => {
    expect(withFile({ ...empty, title: 'Marketing services agreement' }, 'en-04-marketing-1.docx', BEGAN)).toMatchObject({ title: 'Marketing services agreement', named: 'en-04-marketing-1' });
  });

  it('is a photo that was received where it is a picture and nobody said otherwise', () => {
    expect(withFile(empty, 'rack.JPG', BEGAN)).toMatchObject({ kind: 'photo', lifecycle: 'received' });
    expect(withFile(empty, 'rack.pdf', BEGAN)).toMatchObject({ kind: 'correspondence', lifecycle: 'received' });
  });

  it('is what the panel began with again where another file takes a picture\'s place', () => {
    const picture = withFile(empty, 'rack.jpg', BEGAN);
    expect(withFile(picture, 'offer.pdf', BEGAN)).toMatchObject({ kind: 'correspondence', lifecycle: 'received', title: 'offer' });
    expect(withFile(picture, 'offer.pdf', 'drawing')).toMatchObject({ kind: 'drawing', lifecycle: 'draft' });
    expect(withFile({ ...picture, lifecycle: 'approved', stateChosen: true }, 'offer.pdf', BEGAN)).toMatchObject({ kind: 'correspondence', lifecycle: 'approved' });
    expect(withFile({ ...picture, kindChosen: true }, 'offer.pdf', BEGAN)).toMatchObject({ kind: 'photo' });
  });

  it('leaves the kind and the state that were chosen meanwhile', () => {
    expect(withFile({ ...empty, kind: 'drawing', lifecycle: 'draft', kindChosen: true }, 'floor.png', BEGAN)).toMatchObject({ kind: 'drawing', lifecycle: 'draft' });
    // Also where it is the one the panel began with.
    expect(withFile({ ...empty, kindChosen: true }, 'letter.png', BEGAN)).toMatchObject({ kind: 'correspondence' });
    expect(withFile({ ...empty, lifecycle: 'approved', stateChosen: true }, 'letter.png', BEGAN)).toMatchObject({ kind: 'photo', lifecycle: 'approved' });
  });
});

it('a file is called by its name alone, whatever folder it came with', () => {
  expect(nameFrom('C:\\papers\\Letter_of  award.v2.pdf')).toBe('Letter of award.v2');
});
