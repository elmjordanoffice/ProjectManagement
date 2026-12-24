import { expect, it } from 'vitest';
import { beganAt, clashes, set, tell, toSend } from '../registers/correction';
import { questionDraftOf, questionFrom } from './draft';

const of = { question: 'Which date holds for testing?', context: null, decideBy: '2027-03-15', taskId: 'testing', involved: [{ id: 'yousef' }] };

it('a question goes back as it came where nothing was set', () => {
  expect(questionFrom(questionDraftOf(of))).toEqual({ question: 'Which date holds for testing?', context: null, decideBy: '2027-03-15', taskId: 'testing', involved: ['yousef'] });
});

it('what somebody else changed of a question stays, and a day both set is told', () => {
  const before = questionDraftOf(of);
  const mine = set(beganAt(4, before), { context: 'The contract names two.', decideBy: '2027-03-18' }, before);
  const now = questionDraftOf({ ...of, decideBy: '2027-03-22', involved: [{ id: 'yousef' }, { id: 'hana' }] });
  expect(clashes(mine, now)).toEqual(['decideBy']);
  expect(tell(mine, 5, now).news).toEqual({ both: ['decideBy'], theirs: ['involved'] });
  expect(questionFrom({ ...now, ...toSend(mine, now) })).toEqual({ question: 'Which date holds for testing?', context: 'The contract names two.', decideBy: '2027-03-18', taskId: 'testing', involved: ['yousef', 'hana'] });
});
