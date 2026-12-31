import { expect, it } from 'vitest';
import { plainly } from './opened.native';

it('tells the phone’s log which question it was, and nothing of what was asked', () => {
  expect(plainly('/api/auth/get-session')).toBe('auth/get-session');
  expect(plainly('/trpc/me.get,today.page?batch=1&input=%7B%22projectId%22%3A%2201a2309e-04cd-7700-b18b-850f8d9db9d9%22%7D')).toBe('me.get,today.page');
  expect(plainly('/api/projects/01a2309e-04cd-7700-b18b-850f8d9db9d9/documents')).toBe('projects/-/documents');
});
