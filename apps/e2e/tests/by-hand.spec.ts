import { byHandWords, contractPaperWords, headlines, messages, partsWords, scopePageWords, taskPanelWords, type Locale } from '@almodeer/i18n';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, USERS, expectAccessible, holdReads, presetLook, said, signInAs, trpc } from './helpers';
import { like, within } from './shot-page';

/**
 * What the contract says, typed by the project manager (docs/living-plans.md section 4.5): an empty project, with no file and nothing
 * read, from its first deliverable to that deliverable's acceptance. On a desktop in English and on a 390-wide phone in Arabic, on a
 * fresh database with the demo seed, each on a project of its own.
 * - The deliverable is added with its day and how it is accepted, taken back with Undo, added again and renamed. It says who added it.
 * - A milestone is made for it, its check passes, its delivery and the client's answer are recorded, and Scope and quality says that it
 *   is accepted.
 * - A promise and an acceptance test are added where the contract's facts are, and every fact of the project is confirmed and has the
 *   name of who added it.
 * And where the contract is there to be read, a deliverable that was added without its clause is given it from the full table.
 */

test.beforeAll(() => {
  test.setTimeout(180_000);
  resetDatabase();
});

const TODAY = '2027-03-10';

interface Journey {
  where: string;
  locale: Locale;
  phone: boolean;
  project: { name: string; code: string; client: string };
  deliverable: string;
  renamed: string;
  accepted: string;
  duty: string;
  test: string;
}

const JOURNEYS: readonly Journey[] = [
  {
    where: 'on a desktop, in English',
    locale: 'en',
    phone: false,
    project: { name: 'Pharmacy search', code: 'PHS', client: 'Wadi Ghaim Pharmacies' },
    deliverable: 'Search guide',
    renamed: 'Search handbook',
    accepted: 'Three of the staff find a medicine with it',
    duty: 'Name one person who answers for the pharmacies',
    test: 'Every page opens in two seconds',
  },
  {
    where: 'on a phone, in Arabic',
    locale: 'ar',
    phone: true,
    project: { name: 'بحث الصيدليات', code: 'PHA', client: 'صيدليات وادي غيم' },
    deliverable: 'دليل البحث',
    renamed: 'كتيّب البحث',
    accepted: 'يجد ثلاثة من الموظفين دواءً باستخدامه',
    duty: 'تسمية من يجيب عن الصيدليات',
    test: 'تفتح كل صفحة خلال ثانيتين',
  },
];

for (const { where, locale, phone, project, deliverable, renamed, accepted, duty, test: must } of JOURNEYS) {
  test(`a project with no contract file goes from a first deliverable added by hand to its acceptance, ${where}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const [scope, hand, paper, task, m] = [scopePageWords(locale), byHandWords(locale), contractPaperWords(locale), taskPanelWords(locale, TODAY), messages(locale)];
    const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await presetLook(page, locale, 'light');
    await signInAs(page, USERS.layla.email, null);
    const about = { ...project, ourParty: null, startsOn: '2027-03-01', finishesOn: '2027-06-30', template: 'blank', approach: 'step_by_step', managerId: null, clientPart: 'our_side', people: [], language: locale };
    const { projectId } = await trpc<{ projectId: string }>(page.request, 'newProject.create', about, 'mutation');

    const main = page.getByRole('main');
    const panel = (name: string | RegExp) => page.getByRole('dialog', { name: typeof name === 'string' ? like(name) : name });
    const press = (at: Page | Locator, words: string) => at.getByRole('button', { name: like(words) }).click();
    const list = main.getByRole('list', { name: scope.board.label });
    const inList = (name: string) => list.getByRole('button', { name: like(name) });
    /** The facts of the project as they stand, and those that were left out. */
    const facts = async (stand: boolean) =>
      (await trpc<{ kind: string; origin: string; reviewStatus: string; added: { by: string | null } | null }[]>(page.request, 'reading.items', { projectId }, 'query'))
        .filter(({ reviewStatus }) => (reviewStatus !== 'rejected') === stand)
        .map(({ kind: is, origin, reviewStatus, added }) => [is, origin, reviewStatus, added?.by])
        .sort();

    // The project is chosen in the menu of projects, and Scope and quality has nothing to list yet.
    await page.goto('/plan/scope');
    await page.locator('[aria-haspopup="menu"]').and(page.getByRole('button', { name: new RegExp(`^(Qamar patient portal|Wadi Ghaim refill app|${m.todayAll.allProjects}|${project.name})`) })).click();
    await page.getByRole('menuitemradio', { name: within(project.name) }).click();
    await expect(page).toHaveURL(/\/today/);
    await page.goto('/plan/scope');
    await expect(page.getByRole('heading', { level: 1, name: within(headlines.scope.none({ locale, today: TODAY }).lines.join(' ')) })).toBeVisible();
    await expect(main.getByText(like(scope.empty.none))).toBeVisible();

    // The first deliverable: its name, its day and how it is accepted. It says so once it is there, and Undo takes it off again.
    const add = async () => {
      await press(main, hand.titles.deliverable);
      const form = panel(hand.titles.deliverable);
      await form.getByRole('textbox', { name: like(hand.deliverable.name) }).fill(deliverable);
      await form.getByRole('textbox', { name: like(hand.deliverable.day) }).fill('2027-04-20');
      await form.getByRole('textbox', { name: like(hand.deliverable.accepted) }).fill(accepted);
      return form;
    };
    let form = await add();
    await expectAccessible(page);
    await press(form, hand.save);
    await expect(form).toHaveCount(0);
    await expect(main.getByText(within(hand.added.deliverable))).toBeVisible();
    await expect(inList(deliverable)).toBeVisible();
    await expect(list).toContainText(locale === 'ar' ? /20\sأبريل/ : /20\sApr/);
    await main.getByRole('button', { name: like(partsWords(locale).undo) }).last().click();
    await expect(list).toHaveCount(0);
    // It and how it is accepted are both among what was left out, from where they can be put back.
    expect(await facts(true)).toEqual([]);
    expect(await facts(false)).toEqual([
      ['acceptance_criterion', 'manual', 'rejected', 'Layla Haddad'],
      ['deliverable', 'manual', 'rejected', 'Layla Haddad'],
    ]);
    form = await add();
    await press(form, hand.save);
    await expect(inList(deliverable)).toBeVisible();
    await expectAccessible(page);

    // Opened, it says who added it and on which day, and can be given another name.
    await inList(deliverable).click();
    let one = panel(deliverable);
    await expect(one.getByText(within(hand.by))).toContainText('Layla Haddad');
    await expectAccessible(page);
    await press(one, hand.change);
    one = panel(deliverable);
    await one.getByRole('textbox', { name: like(m.itemFields.deliverable.title) }).fill(renamed);
    await press(one, paper.change.save);
    await expect(inList(renamed)).toBeVisible();
    await expect(inList(deliverable)).toHaveCount(0);

    // It has no milestone, so one is made for it in the Schedule, on its day.
    await list.getByRole('button', { name: within(scope.board.linkSaid) }).click();
    await expect(panel(renamed).getByText(like(scope.link.help))).toBeVisible();
    await press(panel(renamed), scope.link.make);
    await expect(main.getByText(like(scope.link.made))).toBeVisible();
    const { tasks } = await trpc<{ tasks: { name: string; milestone: boolean; deadlines: { date: string }[] }[] }>(page.request, 'plan.get', { projectId }, 'query');
    expect(tasks.map(({ name, milestone, deadlines }) => [name, milestone, deadlines.map(({ date }) => date)])).toEqual([[renamed, true, ['2027-04-20']]]);

    // Its first check is how it was said to be accepted, and it passes.
    await inList(renamed).click();
    await panel(renamed).getByRole('button', { name: within(accepted) }).click();
    const check = panel(accepted);
    await press(check, m.registerPages.deliverables.checkStatuses.passed);
    await press(check, scope.one.record);
    await expect(main.getByText(like(scope.one.saved))).toBeVisible();

    // Its delivery and the client's answer are recorded where its milestone is.
    await inList(renamed).click();
    await press(panel(renamed), scope.one.deliver);
    const way = page.getByRole('list', { name: like(task.path.label) });
    await expect(way).toBeVisible();
    const milestone = panel(renamed).filter({ has: way });
    await press(milestone, task.more.deliver);
    const delivery = panel(task.path.form.deliver);
    await delivery.getByRole('textbox', { name: like(task.path.form.day) }).fill(TODAY);
    await delivery.getByRole('button', { name: within(task.path.form.saveDay) }).click();
    await press(milestone, task.path.record);
    const answer = panel(within(task.path.form.record));
    await press(answer, task.path.form.kinds.accepted);
    await answer.getByRole('textbox', { name: like(task.path.form.on) }).fill(TODAY);
    await answer.getByRole('radio', { name: like(m.acceptance.evidenceKinds.email) }).click();
    await press(answer, task.path.form.saveAnswer);
    await expect(way.getByRole('listitem').filter({ hasText: within(task.path.accepted) })).toContainText(within(m.acceptance.evidenceKinds.email));

    // The page heads with it, and it is the client's now.
    await page.goto('/plan/scope');
    await expect(page.getByRole('heading', { level: 1, name: within(headlines.scope.accepted({ locale, today: TODAY }, { n: 1 }).lines.join(' ')) })).toBeVisible();
    await expect(list.getByRole('listitem').filter({ hasText: renamed })).toContainText(within(scope.state.accepted));
    await expectAccessible(page);

    // Any other kind is added where the contract's facts are: here a promise of the client's, and a test for every deliverable.
    await page.goto('/plan/documents/review');
    const kind = async (is: 'obligation' | 'acceptance_criterion') => {
      await press(main, hand.add);
      await page.getByRole('menuitem', { name: like(hand.kinds[is]) }).click();
      return panel(hand.titles[is]);
    };
    const promise = await kind('obligation');
    await promise.getByRole('textbox', { name: like(m.itemFields.obligation.description) }).fill(duty);
    for (const [field, choice] of [
      [m.itemFields.obligation.owedBy, m.itemValues.owedBy.client],
      [m.itemFields.obligation.kind, m.itemValues.obligationKind.provide],
    ] as const) {
      await promise.getByRole('button', { name: new RegExp(`^${field}: `) }).click();
      await page.getByRole('menuitemradio', { name: like(choice) }).click();
    }
    await expectAccessible(page);
    await press(promise, hand.save);
    await expect(said(page, hand.added.obligation, true)).toBeVisible();
    const criterion = await kind('acceptance_criterion');
    await criterion.getByRole('textbox', { name: like(m.itemFields.acceptance_criterion.criterion) }).fill(must);
    await press(criterion, hand.save);
    await expect(said(page, hand.added.acceptance_criterion, true)).toBeVisible();
    await expectAccessible(page);
    // How the deliverable is accepted is a test of the contract's too.
    expect(await facts(true)).toEqual([
      ['acceptance_criterion', 'manual', 'confirmed', 'Layla Haddad'],
      ['acceptance_criterion', 'manual', 'confirmed', 'Layla Haddad'],
      ['deliverable', 'manual', 'corrected', 'Layla Haddad'],
      ['obligation', 'manual', 'confirmed', 'Layla Haddad'],
    ]);
    await context.close();
  });
}

test('a deliverable that was added without its clause is given it from the full table, in the words of the contract', async ({ page }) => {
  const name = 'Training materials';
  // The person's language is kept with their account, and the test before this one chose Arabic for them.
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const added = { projectId: DEMO.project, kind: 'deliverable', fields: { title: name, description: null, dueDate: null, dueRule: null }, clause: null, acceptedWhen: null };
  await trpc(page.request, 'reading.add', added, 'mutation');
  await page.goto('/plan/scope?table=1');
  const row = page.getByRole('table').getByRole('row').filter({ hasText: name });
  await expect(row).not.toContainText('4.1');
  await row.getByRole('button', { name, exact: true }).click();
  await page.getByRole('dialog', { name, exact: true }).getByRole('button', { name: 'Change it', exact: true }).click();
  await page.getByRole('dialog', { name, exact: true }).getByRole('button', { name: 'Choose the clause', exact: true }).click();
  const clauses = page.getByRole('dialog', { name: 'Which clause says it?' });
  await clauses.getByRole('searchbox').fill(name);
  await clauses.getByRole('button', { name: within('Clause 4.1') }).click();
  const words = page.getByRole('dialog', { name: 'Which words say it?' });
  await words.getByRole('radio', { name: within('the training materials') }).click();
  await words.getByRole('button', { name: 'Use these words', exact: true }).click();
  const form = page.getByRole('dialog', { name, exact: true });
  await expect(form.getByText(within('the training materials'))).toBeVisible();
  await expectAccessible(page);
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(row).toContainText('4.1');
  const [fact] = await trpc<{ reviewStatus: string; added: { by: string | null } | null; citations: { clauseRef: string | null; quote: string }[] }[]>(page.request, 'reading.items', { projectId: DEMO.project }, 'query');
  // Its clause was given and its words are as they were first typed, so it is confirmed, not corrected.
  expect(fact).toMatchObject({ reviewStatus: 'confirmed', added: { by: 'Layla Haddad' }, citations: [{ clauseRef: '4.1', quote: expect.stringContaining('the training materials') }] });
});

test('one whose change was just taken back is changed again, and then taken off the list, before the page has read either', async ({ page }) => {
  const [name, other] = ['Poster for the clinics', 'Posters for the clinics'];
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const added = { projectId: DEMO.project, kind: 'deliverable', fields: { title: name, description: null, dueDate: null, dueRule: null }, clause: null, acceptedWhen: null };
  const { facts } = await trpc<{ facts: { id: string }[] }>(page.request, 'reading.add', added, 'mutation');
  const kept = async () => (await trpc<{ id: string; fields: { title: string }; reviewStatus: string }[]>(page.request, 'reading.items', { projectId: DEMO.project }, 'query')).find(({ id }) => id === facts[0]!.id)!;
  await page.goto('/plan/scope');
  const main = page.getByRole('main');
  const open = async (now: string) => {
    await main.getByRole('button', { name: now, exact: true }).click();
    return page.getByRole('dialog', { name: now, exact: true });
  };
  const rename = async (to: string) => {
    await (await open(name)).getByRole('button', { name: 'Change it', exact: true }).click();
    const form = page.getByRole('dialog', { name, exact: true });
    await form.getByRole('textbox', { name: 'Deliverable', exact: true }).fill(to);
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    return form;
  };
  const undo = main.getByRole('button', { name: 'Undo', exact: true });
  await expect(await rename(other)).toHaveCount(0);
  await expect(undo).toBeVisible();

  let arrive = await holdReads(page);
  await undo.click();
  await expect.poll(async () => (await kept()).fields.title).toBe(name);
  // Its first name stands on the page again with the Undo, so it is found by it and written over it.
  const again = await rename('Posters for every clinic');
  arrive();
  await expect(again).toHaveCount(0);
  expect((await kept()).fields.title).toBe('Posters for every clinic');
  await expect(undo).toBeVisible();

  arrive = await holdReads(page);
  await undo.click();
  await expect.poll(async () => (await kept()).fields.title).toBe(name);
  const one = await open(name);
  await one.getByRole('button', { name: 'Take it off the list', exact: true }).click();
  arrive();
  await expect(one).toHaveCount(0);
  await expect(main.getByText('is off the list')).toBeVisible();
  expect((await kept()).reviewStatus).toBe('rejected');
});
