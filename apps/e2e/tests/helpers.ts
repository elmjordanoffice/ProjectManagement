import { expect, type Page } from '@playwright/test';

export const USERS = {
  faris: { email: 'faris@sarab.example', name: 'Faris Nasser' },
  layla: { email: 'layla@sarab.example', name: 'Layla Haddad' },
  yousef: { email: 'yousef@sarab.example', name: 'Yousef Karim' },
  salma: { email: 'salma@qamar-health.example', name: 'Salma Rahman' },
  rami: { email: 'rami@bayan-hosting.example', name: 'Rami Aoun' },
} as const;

/** Signs in through the development endpoint (cookies land in the page's context) and opens a path. */
export async function signInAs(page: Page, email: string, path = '/'): Promise<void> {
  const res = await page.request.post('/api/auth/dev/sign-in', { data: { email } });
  expect(res.ok()).toBe(true);
  await page.goto(path);
}

/** Sets the language and appearance before the app starts, as a returning person would have them. */
export async function presetLook(page: Page, locale: 'en' | 'ar', appearance: 'light' | 'dark'): Promise<void> {
  await page.addInitScript(
    ([l, a]) => {
      localStorage.setItem('almodeer.locale', l);
      localStorage.setItem('almodeer.appearance', a);
      localStorage.setItem('almodeer.justSignedIn', '1');
    },
    [locale, appearance] as const,
  );
}

export function heading(page: Page, name: string | RegExp) {
  return page.getByRole('heading', { level: 1, name });
}
