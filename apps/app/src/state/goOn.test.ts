import { describe, expect, it, vi } from 'vitest';
import { goOnFrom, type Place } from './goOn';

vi.mock('expo-router', () => ({ usePathname: () => '/' }));
vi.mock('../plan/said', () => ({ useSaid: () => ({ success: () => undefined, error: () => undefined }) }));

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
    expect(say).toHaveBeenCalledExactlyOnceWith('Your report is ready.');
  });

  it('is asked of what the page stood on at the press: the same page on another record is another place', () => {
    const { place, saying, say, go, goOn } = pressedIn('/plan/what-if/new first');
    place.at = '/plan/what-if/new second';
    goOn(go, 'Kept');
    expect(go).not.toHaveBeenCalled();
    expect(say).toHaveBeenCalledExactlyOnceWith('Kept');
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
    expect(fail).toHaveBeenCalledExactlyOnceWith('The file wasn’t added. Try again.');
  });

  it('says nothing where there is nothing to say', () => {
    const { place, say, go, goOn } = pressedIn('/today ');
    place.open = false;
    goOn(go);
    expect(go).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
  });
});
