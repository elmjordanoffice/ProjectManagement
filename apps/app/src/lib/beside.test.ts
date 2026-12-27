import { describe, expect, it } from 'vitest';
import { QueryObserver } from '@tanstack/react-query';
import { readBeside } from './beside';
import { freshen } from './freshen';
import { queryClient as qc } from './query';

/** A page that has read its answer once, and whose next one comes when it is let through. */
async function page() {
  let [asked, come] = [0, () => {}];
  const answer = () => (asked++ === 0 ? Promise.resolve('before') : new Promise<string>((done) => (come = () => done('after'))));
  const stop = new QueryObserver(qc, { queryKey: ['page'], queryFn: answer }).subscribe(() => undefined);
  await expect.poll(() => qc.isFetching()).toBe(0);
  return { reads: () => qc.getQueryData(['page']), come: () => come(), end: () => (stop(), qc.clear()) };
}

describe('what is asked for again', () => {
  it('is waited for by whoever asks', async () => {
    const { reads, come, end } = await page();
    let done = false;
    const saved = qc.invalidateQueries({ queryKey: ['page'] }).then(() => (done = true));
    await new Promise((then) => setTimeout(then, 20));
    expect(done).toBe(false);
    come();
    await saved;
    expect(reads()).toBe('after');
    end();
  });

  it('is read beside a turn of Undo, however deep in the step it is asked for, and tells when it is there', async () => {
    const { reads, come, end } = await page();
    const mutation = async () => {
      await Promise.resolve();
      await freshen(qc, [{ queryKey: ['page'] }]);
      return 'taken back';
    };
    const { given, read } = await readBeside(() => mutation().then(async (what) => (await qc.invalidateQueries({ queryKey: ['page'] }), what)));
    expect([given, reads()]).toEqual(['taken back', 'before']);
    come();
    await read;
    expect(reads()).toBe('after');
    end();
  });

  it('is waited for also during a turn where it is drawn already and would fall back without it', async () => {
    const { reads, come, end } = await page();
    const { given, read } = await readBeside(async () => {
      const drawn = qc.refetchQueries({ queryKey: ['page'] });
      setTimeout(come, 20);
      await drawn;
      return reads();
    });
    await read;
    expect(given).toBe('after');
    end();
  });

  it('is waited for again once a turn is over, also one that the server refused', async () => {
    const { come, end } = await page();
    await expect(readBeside(() => Promise.reject(new Error('refused')))).rejects.toThrow('refused');
    let done = false;
    const saved = qc.invalidateQueries({ queryKey: ['page'] }).then(() => (done = true));
    await new Promise((then) => setTimeout(then, 20));
    expect(done).toBe(false);
    come();
    await saved;
    end();
  });
});
