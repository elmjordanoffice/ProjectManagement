import { describe, expect, it, vi } from 'vitest';
import { Busy } from './line';
import { fromDatabase, publicProcedure, router, type Context } from './trpc';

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

  it('refuses a day or a number that the database has no room for, and calls it no fault of ours', () => {
    for (const code of ['22003', '22007', '22008']) expect(fromDatabase(pg(code, 'out of range: "0000-01-01"')), code).toMatchObject({ code: 'BAD_REQUEST', message: 'invalid' });
  });
});

it('says that the server is busy where it has no room for a file just now, and logs no fault of ours', async () => {
  const said = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  const asked = router({ read: publicProcedure.query(() => Promise.reject(new Busy())) }).createCaller({} as Context);
  await expect(asked.read()).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', message: 'busy' });
  expect(said).not.toHaveBeenCalled();
  said.mockRestore();
});
