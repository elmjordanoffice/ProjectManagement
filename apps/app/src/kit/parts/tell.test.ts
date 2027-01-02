import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { letTold, useTell } from './tell';

vi.mock('react-native', () => ({ Platform: { OS: 'web' }, AccessibilityInfo: {} }));
vi.mock('react', async (own) => ({ ...(await own<object>()), useEffect: (run: () => void) => run() }));
vi.mock('../look', () => ({ useLook: () => ({ locale: 'en' }) }));
vi.mock('../../ui/web', () => ({ isWeb: true }));

describe('what a press told', () => {
  const line = { isConnected: true, textContent: '', style: {}, setAttribute: () => {} };
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { createElement: () => line, body: { append: () => {} } });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('goes with its page, once the press that left it has been heard', () => {
    const tell = useTell();
    tell('It ends on 28 February in the Schedule');
    letTold();
    vi.advanceTimersByTime(500);
    expect(line.textContent).toBe('It ends on 28 February in the Schedule');
    vi.advanceTimersByTime(2000);
    expect(line.textContent).toBe('');
  });

  it('stays where the next page tells something of its own meanwhile', () => {
    const tell = useTell();
    tell('Saved');
    vi.advanceTimersByTime(5000);
    letTold();
    tell('Moved to 4 April');
    vi.advanceTimersByTime(5000);
    expect(line.textContent).toBe('Moved to 4 April');
  });
});
