import { expect, it } from 'vitest';
import { toChoose } from './toChoose';

const [omar, layla, dana] = [
  { id: 'omar', onProject: true },
  { id: 'layla', onProject: false },
  { id: 'dana', onProject: false },
];

it('offers whoever is on the project, and somebody removed only where they hold it already', () => {
  expect(toChoose([omar!, layla!, dana!])).toEqual([omar]);
  expect(toChoose([omar!, layla!, dana!], ['dana', null])).toEqual([omar, dana]);
});
