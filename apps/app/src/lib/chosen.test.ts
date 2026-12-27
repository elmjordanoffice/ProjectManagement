import { beforeEach, describe, expect, it } from 'vitest';
import { chosen, settled } from './chosen';
import { tab } from './tab';

const english = { locale: 'en', appearance: 'system' } as const;
const arabic = { locale: 'ar', appearance: 'dark' } as const;

describe('the language and the look of an account', () => {
  beforeEach(() => tab.forget());

  it('are the browser’s where the account has no language yet', () => {
    expect(settled({ locale: null, appearance: 'system' }, { locale: 'ar', appearance: 'system' }, chosen.get())).toEqual({ send: { locale: 'ar' }, take: {} });
  });

  it('stay as they are when the same person signs in on a computer in another language', () => {
    expect(settled(arabic, english, chosen.get())).toEqual({ send: {}, take: arabic });
    expect(settled(english, arabic, chosen.get())).toEqual({ send: {}, take: english });
    expect(settled(arabic, arabic, chosen.get())).toEqual({ send: {}, take: {} });
  });

  it('change where the person chooses, at sign-in too, and only in what they chose', () => {
    chosen.add({ locale: 'en' });
    expect(settled(arabic, english, chosen.get())).toEqual({ send: { locale: 'en' }, take: { appearance: 'dark' } });
  });

  it('are sent until the account has them, and what was chosen after that is sent too', () => {
    chosen.add({ locale: 'ar' });
    chosen.add({ appearance: 'dark' });
    expect(chosen.get()).toEqual({ locale: 'ar', appearance: 'dark' });
    // While this was on its way they went back to English.
    chosen.add({ locale: 'en' });
    chosen.saved({ locale: 'ar', appearance: 'dark' });
    expect(chosen.get()).toEqual({ locale: 'en' });
    chosen.saved({ locale: 'en' });
    expect(chosen.get()).toEqual({});
  });

  it('go with whoever signs out before the account had them', () => {
    chosen.add({ locale: 'ar' });
    tab.forget((key) => key === 'chosen');
    expect(chosen.get()).toEqual({ locale: 'ar' });
    tab.forget();
    expect(chosen.get()).toEqual({});
  });
});
