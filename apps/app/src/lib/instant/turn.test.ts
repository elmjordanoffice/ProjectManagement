import { afterEach, describe, expect, it } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { en as m } from '@almodeer/i18n';
import { lostAnswer } from '../heard';
import { backAndForth, goingOn, turning, UndoRefused } from './turn';
import type { Made, Outcome } from './types';
import { UndoHistory, type UndoStep } from './undo';

const HERE = 'org-1:project-a';
const refusal = (message: string, httpStatus: number) => TRPCClientError.from({ error: { json: undefined, message, code: -32000, data: { code: 'CONFLICT', httpStatus } } } as never);
/** The line broke before it left the device, and while it was on its way. */
const offline = () => new TypeError('Failed to fetch');
const cut = () => {
  const error = offline();
  lostAnswer(error);
  return error;
};

/** A project whose server answers each press in turn: with an error, or by doing it. */
function project(...answers: (Error | null)[]) {
  const history = new UndoHistory();
  history.enter(HERE);
  const said: [string, boolean][] = [];
  const turn = turning({ m, history, scope: HERE, success: (words) => said.push([words, false]), error: (words, again) => said.push([words, !!again]), reread: () => undefined });
  const answer = async () => {
    const error = answers.shift();
    if (error) throw error;
    return null;
  };
  const change = (words: string, more: Partial<UndoStep> = {}) => history.push(HERE, { before: null, after: null, words, revert: answer, reapply: answer, ...more })!;
  return {
    history,
    said,
    change,
    undo: (id?: number) => turn('undo', history.take(HERE, id)!),
    redo: () => turn('redo', history.takeRedo(HERE)!),
    last: () => history.look(HERE)?.words,
  };
}

afterEach(() => onlineManager.setOnline(true));

describe('an undo that got no answer', () => {
  it('waits where it was, says that it isn’t undone, and is undone when it is pressed again', async () => {
    onlineManager.setOnline(false);
    const p = project(offline(), null);
    const first = p.change('Design moved');
    p.change('Build moved');
    await p.undo(first);
    expect(p.said).toEqual([[m.feel.notUndone.offline, true]]);
    expect(p.last()).toBe('Build moved');
    expect(p.history.canRedo()).toBe(false);
    await p.undo(first);
    expect(p.said.at(-1)).toEqual(['Undone: Design moved', false]);
    expect(p.history.look(HERE, first)).toBeUndefined();
    expect(p.history.canRedo()).toBe(true);
  });

  it('may have been done all the same: pressed again and refused, it says so', async () => {
    const p = project(cut(), refusal('changedElsewhere', 409));
    p.change('Design moved');
    await p.undo();
    await p.undo();
    expect(p.said).toEqual([[m.feel.notUndone.unanswered, true], [m.feel.notUndone.already, false]]);
    expect(p.history.canUndo()).toBe(false);
  });

  it('waits too where the fault was ours, or the server was asked too much at once', async () => {
    const p = project(refusal('internal', 500), refusal('tooManyAtOnce', 429), null);
    p.change('Design moved');
    await p.undo();
    await p.undo();
    expect(p.said.map(([, again]) => again)).toEqual([true, true]);
    await p.undo();
    expect(p.history.canUndo()).toBe(false);
  });

  it('is of a change that is drawn at once as well, which isn’t offered to be made again', async () => {
    const p = project(cut(), null);
    p.change('Design moved', { drawn: true });
    await p.undo();
    expect(p.said).toEqual([['Undone: Design moved', false], [m.feel.notUndone.unanswered, true]]);
    expect([p.history.canUndo(), p.history.canRedo()]).toEqual([true, false]);
    await p.undo();
    expect([p.history.canUndo(), p.history.canRedo()]).toEqual([false, true]);
  });
});

it('a change made again that got no answer waits to be made again, until a new one ends that', async () => {
  const p = project(null, null, cut(), cut());
  p.change('Design moved');
  p.change('Build moved');
  await p.undo();
  await p.undo();
  await p.redo();
  expect(p.said.at(-1)).toEqual([m.feel.notRedone.unanswered, true]);
  expect(p.history.lookRedo(HERE)?.words).toBe('Design moved');
  const taken = p.redo();
  p.change('Test moved');
  await taken;
  expect([p.history.canRedo(), p.last(), p.said.at(-1)![1]]).toEqual([false, 'Test moved', false]);
});

it('an undo that is refused for a reason goes, and says why', async () => {
  const p = project(refusal('changedElsewhere', 409), new UndoRefused('Rana has joined since.'), refusal('notAllowed', 403));
  for (const words of ['a', 'b', 'c']) p.change(words);
  for (let press = 0; press < 3; press++) await p.undo();
  expect(p.said).toEqual([[m.plan.cannotUndo, false], ['Rana has joined since.', false], [m.common.notAllowed, false]]);
  expect([p.history.canUndo(), p.history.canRedo()]).toEqual([false, false]);
});

it('a step whose change the server refused meanwhile doesn’t come back with its undo', async () => {
  const p = project(cut());
  const id = p.change('Design moved', { drawn: true });
  const undone = p.undo();
  p.history.drop(id);
  await undone;
  expect([p.history.canUndo(), p.said.at(-1)![1]]).toEqual([false, false]);
});

describe('a change that is drawn in its press', () => {
  /** What each press sets, back and forth between two days, where the server answers as it is told. */
  const made = (day: string, other: string, ends: Outcome<string>['standing'][], sets: string[]): Made<string> => {
    sets.push(day);
    const standing = ends.shift() ?? 'saved';
    return { done: Promise.resolve({ standing, error: 'no answer' } as unknown as Outcome<string>), back: () => made(other, day, ends, sets) };
  };

  it('is taken back by the next press where the first came to nothing, and not made once more', async () => {
    const sets: string[] = [];
    const { turn, stands } = backAndForth(made('tuesday', 'monday', ['saved', 'refused'], sets));
    await expect(turn()).rejects.toBe('no answer');
    expect(stands()).toBe(true);
    await turn();
    expect(stands()).toBe(false);
    await turn();
    expect(sets).toEqual(['tuesday', 'monday', 'monday', 'tuesday']);
  });
});

it('a step of several requests goes on with those that are left', async () => {
  const asked: string[] = [];
  let silent = true;
  const all = goingOn(async (one: string) => {
    asked.push(one);
    if (one === 'b' && silent) throw cut();
    return one.toUpperCase();
  });
  await expect(all(['a', 'b', 'c'])).rejects.toThrow();
  silent = false;
  expect(await all(['a', 'b', 'c'])).toEqual(['A', 'B', 'C']);
  expect(await all(['c'])).toEqual(['C']);
  expect(asked).toEqual(['a', 'b', 'b', 'c', 'c']);
});
