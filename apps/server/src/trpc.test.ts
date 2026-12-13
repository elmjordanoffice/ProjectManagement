import { describe, expect, it } from 'vitest';
import { fromDatabase } from './trpc';

const pg = (code: string, message = 'x') => Object.assign(new Error(message), { code });

describe('database refusals in words the app explains', () => {
  it('reads a deadlock between two changes as changed elsewhere, to read again and try again, as a version conflict is', () => {
    for (const code of ['40001', '40P01']) {
      expect(fromDatabase(pg(code, 'deadlock detected'))).toMatchObject({ code: 'CONFLICT', message: 'changedElsewhere' });
      expect(fromDatabase({ cause: pg(code) })).toMatchObject({ code: 'CONFLICT', message: 'changedElsewhere' });
    }
  });

  it('names each refusal the step 3f functions raise, so the app can say why', () => {
    for (const code of [
      'notInSprint', 'notASprintDay', 'sprintNotActive', 'stuckNotTheirs', 'sprintNotHeld', 'alreadyBecame', 'notATry', 'notALesson', 'notStuck',
      'decisionOpen', 'noSprints', 'unknownOutcome', 'unknownEvidence', 'unknownSubject', 'unknownItem',
    ]) {
      expect(fromDatabase(pg('22023', code)), code).toMatchObject({ code: 'BAD_REQUEST', message: code });
    }
    expect(fromDatabase(pg('22023', 'some text from a row'))).toMatchObject({ code: 'BAD_REQUEST', message: 'noLongerValid' });
  });
});
