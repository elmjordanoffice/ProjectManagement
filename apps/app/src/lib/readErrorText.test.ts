import { afterEach, describe, expect, it } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { messages, type Locale } from '@almodeer/i18n';
import { readErrorText, saveErrorText, whyNotTaken, whyRefused } from './readErrorText';
import { FileRefused } from './refusal';
import { refused } from './trpc';

const STATUS: Record<string, number> = { BAD_REQUEST: 400, UNAUTHORIZED: 401, FORBIDDEN: 403, NOT_FOUND: 404, TIMEOUT: 408, CONFLICT: 409, TOO_MANY_REQUESTS: 429, INTERNAL_SERVER_ERROR: 500 };
const refusal = (code: string, message: string) => TRPCClientError.from({ error: { code: -32000, message, data: { code, httpStatus: STATUS[code] } } } as never);
const unfit = (...issues: object[]) => refusal('BAD_REQUEST', JSON.stringify(issues));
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

  it.each(LOCALES)('asks to try again only what trying again can save (%s)', (locale) => {
    const t = { m: messages(locale) };
    const again = t.m.plan.errors.generic;
    expect(saveErrorText(t, refusal('INTERNAL_SERVER_ERROR', 'internal'))).toBe(again);
    expect(saveErrorText(t, new Error('a fault of the page'))).toBe(again);
    // What the page showed isn't so any more, in words of its own or in none.
    for (const word of ['notWaiting', 'phaseNotEmpty', 'aWordNobodyWroteFor']) expect(saveErrorText(t, refusal('BAD_REQUEST', word)), word).not.toBe(again);
    expect(saveErrorText(t, refusal('BAD_REQUEST', 'aWordNobodyWroteFor'))).toBe(t.m.refusals.since);
    expect(saveErrorText(t, refusal('CONFLICT', 'CONFLICT'))).toBe(t.m.refusals.why.changedElsewhere);
  });

  it.each(LOCALES)('says of what was typed what is wrong with it, and never that the record isn’t there (%s)', (locale) => {
    const t = { m: messages(locale) };
    const tooLong = unfit({ code: 'too_big', origin: 'string', maximum: 300, path: ['name'], message: 'Too big' });
    expect(saveErrorText(t, tooLong)).toContain('300');
    expect(saveErrorText(t, tooLong)).not.toBe(t.m.common.notFound);
    if (locale === 'en') expect(saveErrorText(t, tooLong)).toBe('It’s too long. Shorten it to 300 characters, and save again.');
    // With an id that names nothing beside it, the words are the part that the person can mend.
    expect(saveErrorText(t, unfit({ code: 'invalid_format', format: 'uuid', path: ['id'] }, { code: 'invalid_format', format: 'email', path: ['email'] }))).toBe(t.m.refusals.unfit.address);
    expect(saveErrorText(t, unfit({ code: 'invalid_format', format: 'uuid', path: ['id'] }))).toBe(t.m.common.notFound);
  });
});

describe('whyRefused', () => {
  const m = messages('en');

  it('gives no reason where the server refused nothing, and none beside what is said everywhere', () => {
    for (const error of [new TypeError('Failed to fetch'), refusal('INTERNAL_SERVER_ERROR', 'internal'), refusal('FORBIDDEN', 'notAllowed'), refusal('NOT_FOUND', 'notFound'), null]) expect(whyRefused(m, error)).toBeUndefined();
  });

  it('takes a request that was never decided for no refusal: it may pass the next time', () => {
    for (const error of [new TypeError('Failed to fetch'), refusal('TIMEOUT', 'TIMEOUT'), refusal('TOO_MANY_REQUESTS', 'tooManyAtOnce'), refusal('INTERNAL_SERVER_ERROR', 'internal')]) expect(refused(error)).toBe(false);
    for (const error of [refusal('BAD_REQUEST', 'dayTaken'), refusal('FORBIDDEN', 'notAllowed'), refusal('NOT_FOUND', 'notFound'), refusal('CONFLICT', 'changedElsewhere')]) expect(refused(error)).toBe(true);
    expect(whyRefused(m, refusal('TIMEOUT', 'TIMEOUT'))).toBeUndefined();
    expect(whyRefused(m, refusal('TOO_MANY_REQUESTS', 'tooManyAtOnce'))).toMatch(/in a minute/);
  });

  it('reads a refusal of a file as that of a change', () => {
    expect(whyRefused(m, new FileRefused('project_archived', 403))).toBe(whyRefused(m, refusal('FORBIDDEN', 'projectArchived')));
  });
});

it('says why a file wasn’t taken, and asks for it again only where that can help', () => {
  const m = messages('en');
  const words = { tooLarge: 'large', failed: 'again' };
  expect(whyNotTaken(m, words, 'tooLarge', new FileRefused('too_large', 413))).toBe('large');
  expect(whyNotTaken(m, words, 'failed', new FileRefused('not_allowed', 403))).toBe(m.common.notAllowed);
  expect(whyNotTaken(m, words, 'failed', new FileRefused('not_found', 404))).toBe(m.common.notFound);
  expect(whyNotTaken(m, words, 'failed', undefined)).toBe('again');
});
