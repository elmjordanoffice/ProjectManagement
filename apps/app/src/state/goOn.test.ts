import { describe, expect, it, vi } from 'vitest';
import { goOnFrom, turnFrom, type Beside, type Place } from './goOn';

vi.mock('expo-router', () => ({}));
vi.mock('../kit/look', () => ({}));
vi.mock('../plan/said', () => ({}));
vi.mock('../ui', () => ({}));

const pressedIn = (at: string) => {
  const place: Place = { at, open: true };
  const [say, fail, go] = [vi.fn(), vi.fn(), vi.fn()];
  const saying = { success: say, error: fail };
  return { place, saying, say, fail, go, goOn: goOnFrom(place, saying) };
};

describe('what happens once the server has answered', () => {
  it('goes on for somebody who still waits where they pressed, and says nothing more', () => {
    const { say, go, goOn } = pressedIn('/report/reports ');
    goOn(go, 'Your report is ready.');
    expect(go).toHaveBeenCalledOnce();
    expect(say).not.toHaveBeenCalled();
  });

  it('leaves somebody where they are who closed the panel or left the page, and says that it is done', () => {
    const { place, say, go, goOn } = pressedIn('/report/reports ');
    place.open = false;
    goOn(go, 'Your report is ready.');
    expect(go).not.toHaveBeenCalled();
    expect(say).toHaveBeenCalledExactlyOnceWith('Your report is ready.', undefined);
    const way = () => undefined;
    goOn(go, 'Your report is ready.', 'success', way);
    expect(say).toHaveBeenLastCalledWith('Your report is ready.', way);
  });

  it('is asked of what the page stood on at the press: the same page on another record is another place', () => {
    const { place, saying, say, go, goOn } = pressedIn('/plan/what-if/new first');
    place.at = '/plan/what-if/new second';
    goOn(go, 'Kept');
    expect(go).not.toHaveBeenCalled();
    expect(say).toHaveBeenCalledExactlyOnceWith('Kept', undefined);
    // Pressed again there, it is that one's own.
    goOnFrom(place, saying)(go);
    expect(go).toHaveBeenCalledOnce();
  });

  it('says what failed as a failure, to somebody who has left', () => {
    const { place, say, fail, go, goOn } = pressedIn('/plan/documents ');
    place.open = false;
    goOn(go, 'The file wasn’t added. Try again.', 'error');
    expect(go).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
    expect(fail).toHaveBeenCalledExactlyOnceWith('The file wasn’t added. Try again.', undefined);
    const again = () => undefined;
    goOn(go, 'The file wasn’t added.', 'error', again);
    expect(fail).toHaveBeenLastCalledWith('The file wasn’t added.', again);
  });

  it('says nothing where there is nothing to say', () => {
    const { place, say, go, goOn } = pressedIn('/today ');
    place.open = false;
    goOn(go);
    expect(go).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
  });
});

describe('what an answer may do with the panels of a page', () => {
  type Panel = 'judge' | 'change' | 'drafts' | 'invite' | 'invitation' | null;
  /** A page that holds one panel at a time. `drawn` gives what a panel is handed as it is drawn. */
  const page = (first: Panel) => {
    const beside: Beside<Panel> = { now: { of: first }, drawn: true };
    const open = (of: Panel) => void (beside.now = { of });
    return { beside, open, drawn: () => turnFrom(beside.now, beside, open) };
  };

  it('shuts the panel it was sent from, or puts the next one in its place, and says that it did', () => {
    const { beside, open, drawn } = page('judge');
    expect(drawn()(null)).toBe(true);
    expect(beside.now.of).toBeNull();
    open('change');
    expect(drawn()('drafts')).toBe(true);
    expect(beside.now.of).toBe('drafts');
  });

  it('leaves the panel that was opened since, also where it is the same one opened again', () => {
    const { beside, open, drawn } = page('judge');
    const sent = drawn();
    open(null);
    open('change');
    expect(sent(null)).toBe(false);
    expect(beside.now.of).toBe('change');
    open('judge');
    expect(sent(null)).toBe(false);
    expect(beside.now.of).toBe('judge');
  });

  it('opens nothing for somebody who has shut it, or has left the page', () => {
    const { beside, open, drawn } = page('invite');
    const sent = drawn();
    open(null);
    expect(sent('invitation')).toBe(false);
    expect(beside.now.of).toBeNull();
    open('invite');
    const late = drawn();
    beside.drawn = false;
    expect(late('invitation')).toBe(false);
    expect(beside.now.of).toBe('invite');
  });
});
