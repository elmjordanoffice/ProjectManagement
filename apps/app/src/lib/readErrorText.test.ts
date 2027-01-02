import { afterEach, describe, expect, it } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { messages, type Locale } from '@almodeer/i18n';
import { readErrorText, saveErrorText } from './readErrorText';

const refusal = (code: string, message: string) => TRPCClientError.from({ error: { code: -32000, message, data: { code } } } as never);
const LOCALES: Locale[] = ['en', 'ar'];
const connection = { en: /connection|offline/i, ar: /اتصال|متصل/ };

afterEach(() => onlineManager.setOnline(true));

describe('readErrorText', () => {
  it.each(LOCALES)('gives each reason a page did not load its own words, and only an unreachable server names the connection (%s)', (locale) => {
    const t = { m: messages(locale) };
    const reasons = {
      notFound: refusal('NOT_FOUND', 'notFound'),
      notAllowed: refusal('FORBIDDEN', 'notAllowed'),
      unreachable: new TypeError('Failed to fetch'),
      busy: refusal('SERVICE_UNAVAILABLE', 'busy'),
      ours: refusal('INTERNAL_SERVER_ERROR', 'internal'),
    };
    const said = Object.fromEntries(Object.entries(reasons).map(([k, e]) => [k, readErrorText(t, e)]));
    expect(new Set(Object.values(said).map((s) => `${s!.title} ${s!.body}`)).size).toBe(5);
    for (const [k, s] of Object.entries(said)) expect(connection[locale].test(`${s!.title} ${s!.body}`), k).toBe(k === 'unreachable');
    // Asking again cannot change that a record is not there, or not theirs.
    expect(Object.entries(said).filter(([, s]) => s!.again).map(([k]) => k)).toEqual(['unreachable', 'busy', 'ours']);
  });

  it('reads the code a page passes as its detail just as it reads the error', () => {
    const t = { m: messages('en') };
    for (const e of [refusal('NOT_FOUND', 'notFound'), refusal('FORBIDDEN', 'notAllowed'), new TypeError('Load failed'), new TypeError('Network request failed')]) {
      expect(readErrorText(t, e.message)).toEqual(readErrorText(t, e));
    }
  });

  it('says a page is not here when its address names nothing', () => {
    const malformed = refusal('BAD_REQUEST', JSON.stringify([{ code: 'invalid_format', format: 'uuid', path: ['id'], message: 'Invalid UUID' }]));
    expect(readErrorText({ m: messages('en') }, malformed).title).toBe(messages('en').common.notFound);
    expect(readErrorText({ m: messages('en') }, malformed.message).title).toBe(messages('en').common.notFound);
  });

  it('claims no reason where it was given none, and names the connection while the device is offline', () => {
    const t = { m: messages('en') };
    expect(readErrorText(t, undefined)).toEqual({ fault: 'unknown', title: 'This didn’t load', body: null, again: true });
    onlineManager.setOnline(false);
    expect(readErrorText(t, undefined).body).toMatch(/connection/);
  });
});

it.each(LOCALES)('says that what was sent is too much at once (%s)', (locale) => {
  const t = { m: messages(locale) };
  expect(saveErrorText(t, refusal('PAYLOAD_TOO_LARGE', 'tooLarge'))).toBe(t.m.common.saveTooLarge);
});

it('takes no blame for a refusal the server names, and gives no reason of its own', () => {
  expect(readErrorText({ m: messages('en') }, refusal('BAD_REQUEST', 'conversionNotOffered'))).toMatchObject({ fault: 'unknown', body: null, again: true });
});

describe('saveErrorText', () => {
  it.each(LOCALES)('says that the server is busy, of a change and of a file (%s)', (locale) => {
    const t = { m: messages(locale) };
    for (const e of [refusal('SERVICE_UNAVAILABLE', 'busy'), new Error('download failed with status 503')]) expect(saveErrorText(t, e)).toBe(t.m.common.errorBusy);
    expect(saveErrorText(t, new Error('download failed with status 500'))).not.toBe(t.m.common.errorBusy);
  });

  it('says nothing was saved when the device was offline, and does not say so when an answer was lost on the way', () => {
    const t = { m: messages('en') };
    const lost = new TypeError('Failed to fetch');
    expect(saveErrorText(t, lost)).not.toMatch(/nothing was saved/i);
    onlineManager.setOnline(false);
    expect(saveErrorText(t, lost)).toBe('You’re offline. Nothing was saved.');
  });

  it('keeps the connection out of a refusal and of a fault of ours', () => {
    const t = { m: messages('en') };
    expect(saveErrorText(t, refusal('FORBIDDEN', 'notAllowed'))).toBe(messages('en').common.notAllowed);
    expect(saveErrorText(t, refusal('INTERNAL_SERVER_ERROR', 'x'))).toBe('That did not save. Try again.');
  });
});
