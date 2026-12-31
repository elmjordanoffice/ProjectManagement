import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Moment } from './vibrate';

const phone = vi.hoisted(() => ({ OS: 'ios', felt: [] as string[] }));
vi.mock('react-native', () => ({ Platform: phone }));
vi.mock('expo-haptics', () => {
  const feels =
    (how: string) =>
    (what = '') => {
      phone.felt.push(what ? `${how} ${what}` : how);
      return Promise.reject(new Error('it has nothing to vibrate with'));
    };
  return {
    AndroidHaptics: { Gesture_End: 'gesture-end', Segment_Tick: 'segment-tick', Confirm: 'confirm', Reject: 'reject' },
    ImpactFeedbackStyle: { Medium: 'medium' },
    NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
    impactAsync: feels('impact'),
    notificationAsync: feels('notification'),
    performAndroidHapticsAsync: feels('android'),
    selectionAsync: feels('selection'),
  };
});

const moments: Moment[] = ['letGo', 'passed', 'recorded', 'met', 'refused'];
const src = join(__dirname, '..');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.ts$/.test(name))
  .map((name) => ({ name: relative(src, join(src, name)), text: readFileSync(join(src, name), 'utf8') }));

describe('what is felt in the hand', () => {
  beforeEach(() => {
    phone.felt = [];
    vi.resetModules();
  });

  it.each([
    ['ios', ['impact medium', 'selection', 'notification success', 'notification success', 'notification warning']],
    ['android', ['android gesture-end', 'android segment-tick', 'android confirm', 'android confirm', 'android reject']],
  ])('is one thing for each moment, in the words of the phone: %s', async (os, felt) => {
    phone.OS = os;
    const { allowVibration, vibrate } = await import('./vibrate.native');
    allowVibration(true);
    moments.forEach(vibrate);
    expect(phone.felt).toEqual(felt);
  });

  it('is nothing before the account’s own choice is known, and nothing once it is turned off', async () => {
    const { allowVibration, vibrate } = await import('./vibrate.native');
    moments.forEach(vibrate);
    allowVibration(true);
    allowVibration(false);
    moments.forEach(vibrate);
    expect(phone.felt).toEqual([]);
  });

  it('is nothing in a browser, which doesn’t load what vibrates', async () => {
    const { allowVibration, vibrate } = await import('./vibrate');
    allowVibration(true);
    moments.forEach(vibrate);
    expect(phone.felt).toEqual([]);
    expect(files.filter(({ text }) => text.includes('expo-haptics')).map(({ name }) => name)).toEqual(['kit/vibrate.native.ts']);
  });

  it('comes from these places alone: never from opening, closing, scrolling or a plain press', () => {
    const calls = files.flatMap(({ name, text }) => [...text.matchAll(/\bvibrate\(('?\w+'?)\)/g)].map(([, moment]) => `${name}: ${moment}`));
    expect(calls.sort()).toEqual([
      "drawings/chain/DayRuler.tsx: 'letGo'",
      "drawings/chain/DayRuler.tsx: 'passed'",
      'lib/felt.ts: moment',
      "lib/instant/Provider.tsx: 'refused'",
      "plan/actions.tsx: 'met'",
      "plan/actions.tsx: 'met'",
      "schedule/usePulls.ts: 'letGo'",
      "schedule/usePulls.ts: 'passed'",
      "schedule/useSlide.ts: 'letGo'",
      "schedule/useSlide.ts: 'passed'",
      "today/dayData.ts: 'met'",
    ]);
  });
});
