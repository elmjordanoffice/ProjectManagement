import { describe, expect, it } from 'vitest';
import { plainly } from './opened.native';

/** Of the kind that the links people get end in (made up). */
const TOKEN = 'q7Zk3vXb_0dLw-T9sHnR4cYmE1uPjA6gFoVi2KxNtBQ';
const ID = '01a2309e-04cd-7700-b18b-850f8d9db9d9';

describe('what of a question to the server stands in the phone’s log', () => {
  it('names our own questions, and nothing of what was asked', () => {
    expect(plainly(`/trpc/me.get,today.page?batch=1&input=%7B%22projectId%22%3A%22${ID}%22%7D`)).toBe('me.get,today.page');
    expect(plainly('/trpc/plan.updateTask')).toBe('plan.updateTask');
  });

  it('gives the way of signing in without its query', () => {
    expect(plainly('/api/auth/get-session')).toBe('auth/get-session');
    expect(plainly(`/api/auth/dev/sign-in?next=${TOKEN}`)).toBe('auth/dev/sign-in');
  });

  it('gives of any other address its first word alone', () => {
    expect(plainly(`/api/projects/${ID}/documents`)).toBe('projects');
    expect(plainly(`/api/r/${TOKEN}/file`)).toBe('r');
    expect(plainly(`/api/p/${TOKEN}/items/${ID}`)).toBe('p');
    expect(plainly('/api/config')).toBe('config');
    expect(plainly(`/api/something-new/${TOKEN}`)).toBe('something-new');
    expect(plainly(`/elsewhere/${TOKEN}`)).toBe('-');
    expect(plainly(`https://other.example/${TOKEN}`)).toBe('-');
  });

  it('says nothing of a secret that stands where a name belongs', () => {
    for (const secret of [TOKEN, TOKEN.toLowerCase(), 'q'.repeat(43), ID, '4711', 'layla@sarab.example']) {
      for (const path of [`/trpc/${secret}`, `/trpc/me.${secret}`, `/trpc/me.get,${secret}`, `/api/${secret}`, `/api/auth/${secret}`, `/api/auth/reset-password/${secret}`, `/${secret}`, secret, `/api/r/${secret}`, `/api/r?${secret}`, `/api/r#${secret}`]) {
        expect(plainly(path), path).not.toContain(secret);
      }
    }
  });
});
