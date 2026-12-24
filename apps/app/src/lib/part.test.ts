import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPart, lostBy, PartLost } from './part';
import { faultOf } from './readErrorText';

/** As the browser's loader fails: with the address that didn't answer. */
const failed = (request?: string) => Object.assign(new Error(`Loading module ${request} failed.`), { request });
const never = () => Promise.reject(new Error('nobody asks'));

describe('a part of the app', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is asked for once more when it doesn’t come, and is there then', async () => {
    const code = vi.fn().mockRejectedValueOnce(failed('/a.js')).mockResolvedValueOnce('it');
    const got = getPart(code, never);
    await vi.advanceTimersByTimeAsync(0);
    expect(code).toHaveBeenCalledTimes(1);
    await vi.runAllTimersAsync();
    expect(await got).toBe('it');
    expect(code).toHaveBeenCalledTimes(2);
  });

  it('is gone only where the server says so, and out of reach where nobody answers', async () => {
    const why = async (status: number | null) => {
      const code = vi.fn().mockRejectedValue(failed('/a.js'));
      const got = getPart(code, () => Promise.resolve(status)).catch((lost: PartLost) => [lost.why, faultOf(lost)]);
      await vi.runAllTimersAsync();
      expect(code).toHaveBeenCalledTimes(2);
      return got;
    };
    expect(await why(404)).toEqual(['gone', 'ours']);
    expect(await why(null)).toEqual(['line', 'unreachable']);
    // It is there and can't be used, or the server is ill: that is no new version, and no fault of the connection.
    expect(await why(200)).toEqual(['ours', 'ours']);
    expect(await why(502)).toEqual(['ours', 'ours']);
  });

  it('that broke by itself asks nobody', async () => {
    expect((await lostBy(new TypeError('x is undefined'), never)).why).toBe('ours');
    const known = new PartLost('gone', null);
    expect(await lostBy(known, never)).toBe(known);
  });
});
