import { describe, expect, it } from 'vitest';
import { projectEnd } from './endsOf';

type Read = NonNullable<Parameters<typeof projectEnd>[3]>;
const project = { id: 'p', name: 'Wadi Ghaim refill app', startsOn: '2027-01-01' };
const open = { onPress: () => undefined };
const read = (over: Partial<Read>): Read => ({ projectId: 'p', contract: '2027-07-29', status: 'on_track', since: '2027-01-01', finish: { contract: '2027-07-29', finished: null, restToPlan: { on: '2027-07-10', days: -19 }, atPace: { on: '2027-07-15', days: -14 }, oneDate: false, noDate: false }, live: { done: false, on: null }, ...over }) as Read;

describe('a project of the reader’s, on the calendar of their projects', () => {
  it('has its contract’s date, both finishes and its status in words', () => {
    expect(projectEnd('en', '2027-03-10', project, read({}), { open })).toMatchObject({ start: '2027-01-01', due: { on: '2027-07-29' }, lands: { plan: '2027-07-10', pace: '2027-07-15' }, status: { stone: 'done', words: 'On track' }, met: false });
  });
  it('says a live project went live, and draws no forecast of it', () => {
    const live = read({ status: 'finished', finish: { ...read({}).finish!, finished: { on: '2026-10-28', days: 28, accepted: true } }, live: { done: true, on: '2026-10-28' } } as unknown as Partial<Read>);
    expect(projectEnd('en', '2027-03-10', project, live, { open })).toMatchObject({ lands: null, met: true, metOn: '2026-10-28', status: { words: 'Went live' } });
  });
  it('gives someone who reads no forecast the contract’s date alone', () => {
    expect(projectEnd('en', '2027-03-10', project, read({ status: null, since: null, finish: null } as Partial<Read>), { open })).toMatchObject({ status: null, due: { on: '2027-07-29' }, lands: null });
    expect(projectEnd('en', '2027-03-10', project, undefined, { open })).toMatchObject({ status: null, due: null, lands: null, met: false });
  });
});
