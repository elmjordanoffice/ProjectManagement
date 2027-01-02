import { expect, test, type Browser, type Page } from '@playwright/test';
import { frameWords, headlines, interpolate, invitedPageWords, isolateName, messages, partsWords, signInWords, taskPanelWords, unfitWords, type Locale } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { onTheProject, roleOnTheProject, signInsEnd } from './database-clock';
import { DEMO, USERS, presetLook, signInAs, trpc } from './helpers';

/**
 * What an open page hears of what happens elsewhere (docs/architecture.md sections 3.6.1 and 7), with two people side by side in
 * both languages, on the demo as seeded: what one of them changes stands on the other's page without a press, and what is being
 * typed there stays; a sign-in that ended, a project that is no longer theirs and another role are each said as what they are; and
 * a refusal says why.
 */

test.beforeAll(() => {
  test.setTimeout(180_000);
  resetDatabase();
});

const LOCALES: readonly Locale[] = ['en', 'ar'];
const HANDBOOK = 'Write the operations handbook';
const PROJECT = 'Qamar patient portal';

/** Somebody at a window of their own. */
async function at(browser: Browser, email: string, locale: Locale, path: string): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await presetLook(page, locale, 'light');
  await signInAs(page, email, path);
  return page;
}

const tasks = async (page: Page) => (await trpc<{ tasks: { id: string; name: string; version: number }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks;
const called = async (page: Page, name: string) => (await tasks(page)).find((t) => t.name === name)!;
/** Where the comment on the open task is written. */
const comment = (page: Page, locale: Locale) => page.getByRole('dialog').getByRole('combobox', { name: taskPanelWords(locale, '2027-03-10').said.write });

for (const locale of LOCALES) {
  test(`what somebody changes stands on another’s open page, and what is being typed there stays (${locale})`, async ({ browser }) => {
    const hana = await at(browser, USERS.hana.email, locale, '/today');
    const layla = await at(browser, USERS.layla.email, locale, '/run/tasks?view=list');
    const { id } = await called(layla, HANDBOOK);
    await layla.goto(`/run/tasks?view=list&task=${id}`);
    const write = comment(layla, locale);
    await write.fill('Half a sentence');
    const lines: string[] = [];
    layla.on('request', (request) => void (request.url().includes('/api/live') && lines.push(request.url())));

    const name = locale === 'en' ? 'Ask for the test copy' : 'طلب نسخة الاختبار';
    await trpc(hana.request, 'plan.addTask', { projectId: DEMO.project, name }, 'mutation');
    await expect(layla.getByText(name, { exact: true }).first()).toBeAttached();
    await expect(write).toHaveValue('Half a sentence');
    await expect(write).toBeFocused();

    // Nor is another line opened for it.
    expect(lines).toEqual([]);
    await write.fill('');
    await layla.context().close();
    await hana.context().close();
  });

  test(`a sign-in that ended elsewhere is said once, and signing in again brings the page back with the words (${locale})`, async ({ browser }) => {
    const layla = await at(browser, USERS.layla.email, locale, '/run/tasks?view=list');
    const { id } = await called(layla, HANDBOOK);
    await layla.goto(`/run/tasks?view=list&task=${id}`);
    const write = comment(layla, locale);
    await write.fill('Dana has the files');
    await signInsEnd(USERS.layla.email);
    await write.press('Control+Enter');

    const [first, second] = headlines.signIn.ended({ locale }).lines;
    const said = layla.getByRole('heading', { level: 1 });
    await expect(said).toContainText(first!);
    if (second) await expect(said).toContainText(second);
    const { ended } = signInWords(locale);
    await expect(layla.getByText(`${ended.same} ${ended.kept}`)).toBeVisible();
    await expect(layla.getByText(PROJECT)).toHaveCount(0);

    await layla.getByRole('button', { name: /^Layla Haddad/ }).click();
    await expect(write).toHaveValue('Dana has the files');
    expect(new URL(layla.url()).pathname).toBe('/run/tasks');
    await write.fill('');
    await layla.context().close();
  });

  test(`somebody whose role changes, and who is then taken off the project, is told and taken where they may be (${locale})`, async ({ browser }) => {
    const { place } = frameWords(locale);
    const m = messages(locale);
    const name = isolateName(locale, PROJECT);
    const before = await at(browser, USERS.yousef.email, locale, '/plan/schedule');
    await expect(before.getByRole('heading', { level: 1 })).toBeVisible();

    await roleOnTheProject(USERS.yousef.email, 'observer');
    await expect(before.getByText(interpolate(place.role, { name, role: m.projectRoles.observer }))).toBeVisible();
    await before.getByRole('button', { name: place.read }).click();
    await before.context().close();
    await roleOnTheProject(USERS.yousef.email, 'team');

    // A task of it stands open as they are taken off. It goes too, and says nothing of its own: it is still in the plan.
    const yousef = await at(browser, USERS.yousef.email, locale, '/run/tasks?view=list');
    const { id } = await called(yousef, HANDBOOK);
    await yousef.goto(`/run/tasks?view=list&task=${id}`);
    await expect(comment(yousef, locale)).toBeVisible();
    await onTheProject(USERS.yousef.email, false);
    await expect(yousef.getByText(interpolate(place.gone, { name }))).toBeVisible();
    await expect(yousef).not.toHaveURL(/run/);
    await expect(yousef.getByRole('dialog')).toHaveCount(0);
    await expect(yousef.getByRole('button', { name: place.read })).toBeVisible();
    // What the task would say comes once it was looked for in the next project, if it comes at all.
    await yousef.waitForLoadState('networkidle');
    await expect(yousef.getByText(taskPanelWords(locale, '2027-03-10').gone)).toHaveCount(0);
    await expect(yousef.getByText(m.common.notAllowed)).toHaveCount(0);
    await onTheProject(USERS.yousef.email, true);
    await yousef.context().close();
  });

  test(`a name that is too long is said to be too long, and by how much (${locale})`, async ({ browser }) => {
    const layla = await at(browser, USERS.layla.email, locale, '/run/tasks?view=list');
    const { id } = await called(layla, HANDBOOK);
    await layla.goto(`/run/tasks?view=list&task=${id}`);
    const w = taskPanelWords(locale, '2027-03-10');
    await layla.getByRole('button', { name: w.named(w.name.press, HANDBOOK) }).click();
    await layla.getByRole('textbox', { name: w.name.label }).fill('n'.repeat(340));
    await layla.getByRole('button', { name: w.name.save }).click();
    await expect(layla.getByText(unfitWords(messages(locale), { code: 'too_big', origin: 'string', maximum: 300 })!)).toBeVisible();
    await expect(layla.getByText(messages(locale).common.notFound)).toHaveCount(0);
    await layla.context().close();
  });

  test(`an invitation that was withdrawn while it stood open says so when it is accepted (${locale})`, async ({ browser }) => {
    const layla = await at(browser, USERS.layla.email, locale, '/today');
    const email = `tariq.${locale}@example.test`;
    const { link, id } = await trpc<{ link: string; id: string }>(layla.request, 'invitations.create', { email, orgRole: 'member', projectId: DEMO.project, projectRole: 'team' }, 'mutation');
    const tariq = await at(browser, email, locale, new URL(link).pathname);
    const w = invitedPageWords(locale);
    const join = tariq.getByRole('button', { name: w.join });
    await expect(join).toBeVisible();
    await trpc(layla.request, 'invitations.revoke', { id }, 'mutation');
    await join.click();
    await expect(tariq.getByText(w.withdrawn)).toBeVisible();
    await expect(join).toHaveCount(0);
    await expect(tariq.getByText(partsWords(locale).tryAgain)).toHaveCount(0);
    await tariq.context().close();
    await layla.context().close();
  });
}
