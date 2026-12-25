import { expect, it } from 'vitest';
import { draftName } from '../drafts/names';
import { draftAt, writeDraft } from '../drafts/store';
import { forgetMessage, forgetRemoved } from './turned';

const LAYLA = { person: 'layla', organisation: 'elm', project: 'qpp' };
const at = (from: string, kind: string) => draftName('fromMessage', `${from} ${kind}`, LAYLA);
const WORDS = 'Hana says the client may cancel the second phase';

/** Two messages that were being turned into records: the first as a risk, and from its card as a promise; the second as a task. */
function begun() {
  const places = [at('m1', 'risk'), at('card1', 'commitment'), at('m2', 'task')] as const;
  places.forEach((name, i) => writeDraft(name, { what: WORDS, about: i < 2 ? 'm1' : 'm2' }));
  return () => places.map((name) => draftAt(name) !== undefined);
}

it('what was begun from a message goes with it once a reading of the channel says that it was removed', () => {
  const stand = begun();
  forgetRemoved([{ id: 'm1', removed: null }, { id: 'm2', removed: null }]);
  expect(stand()).toEqual([true, true, true]);
  forgetRemoved([{ id: 'm1', removed: 'writer' }, { id: 'm2', removed: null }]);
  expect(stand()).toEqual([false, false, true]);
});

it('and once the server says so to the panel itself', () => {
  const stand = begun();
  forgetMessage('m2');
  expect(stand()).toEqual([true, true, false]);
});
