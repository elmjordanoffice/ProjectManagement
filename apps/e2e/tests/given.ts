import type { Page } from '@playwright/test';
import { darkTile } from './helpers';

/**
 * Reads the first thing on All my projects, which was given to this person and not opened yet, and goes back. It was
 * opened once its page says so, and only then is it no longer asked for.
 */
export async function readWhatWasGiven(page: Page, what: string): Promise<void> {
  const opened = page.waitForResponse((answer) => answer.url().includes('matters.opened') && answer.ok());
  await darkTile(page).getByRole('button', { name: `Read it: ${what}`, exact: true }).click();
  await opened;
  await page.goto('/today/all');
}
