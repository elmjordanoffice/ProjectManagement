import { expect, test, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, USERS, ensureReading, preparePlanSet, presetLook, signInAs, trpc } from './helpers';

/**
 * Visual regression for the core screens: each is compared with the picture committed beside this
 * file (visual.spec.ts-snapshots/), and any change fails the build. Before the first picture the
 * database is made afresh and seeded, so the screens show the demo with no other test's changes,
 * even when the journeys ran first in the same run (`pnpm --filter @almodeer/e2e visual` runs these
 * alone). After a deliberate change, look at the new pictures and commit them:
 * `pnpm --filter @almodeer/e2e visual --update-snapshots`.
 *
 * What would change a picture without the app changing is held still:
 * - the fonts: the project gives Chromium only the faces the app bundles (fonts/fonts.conf), and
 *   each test waits for the app's own web fonts before it compares;
 * - the date: the server's today is pinned (ALMODEER_TODAY), and the browser's clock starts at the
 *   same day, as the Overview's greeting reads the hour;
 * - motion: reduced motion is asked for, animations are stopped and the text caret is hidden;
 * - pictures: each is drawn again once it has decoded (redrawImages);
 * - the time zone and language of the browser (playwright.config.ts).
 *
 * The plans are the hand-written answers in fixtures/demo-plans.ts, served through the real
 * drafting pipeline, as in the other browser tests.
 */

/** The moment the demo is set at: ALMODEER_TODAY in playwright.config.ts, mid-morning in Riyadh. */
const NOW = new Date('2027-03-10T10:00:00+03:00');

/**
 * How far a picture may drift before it fails. A pixel counts as changed when its colour moves by
 * more than 0.02 on pixelmatch's 0 to 1 scale (about five steps of grey out of 255), and a picture
 * fails when more than 0.05% of its pixels change (648 at the desktop size). The same Chromium
 * build on another processor can round soft shadows and blurred glass a step or two differently,
 * and smooth a few glyph edges differently; that is all this absorbs. A colour token moved by a few
 * steps, a moved element or a line of text that wraps differently changes far more, and fails.
 */
const TOLERANCE = { threshold: 0.02, maxDiffPixelRatio: 0.0005 } as const;

const SIZES = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
} as const;

type Look = { size: keyof typeof SIZES; locale: 'en' | 'ar'; appearance: 'light' | 'dark' };

const EN: Look = { size: 'desktop', locale: 'en', appearance: 'light' };
const AR: Look = { size: 'desktop', locale: 'ar', appearance: 'light' };
const DARK: Look = { size: 'desktop', locale: 'en', appearance: 'dark' };
const PHONE: Look = { size: 'phone', locale: 'en', appearance: 'light' };

type Screen = {
  name: string;
  path: string;
  signedIn: boolean;
  looks: Look[];
  /** The page has drawn what the picture is of. */
  ready: (page: Page, ar: boolean) => Promise<void>;
  /** Text that differs from one run to the next by its nature, such as the moment a job ran. */
  mask?: (page: Page) => Locator[];
};

const h1 = (page: Page, en: string, ar: string, isAr: boolean) => expect(page.getByRole('heading', { level: 1, name: isAr ? ar : en })).toBeVisible();

const SDD = 'Write the solution design document';

const SCREENS: Screen[] = [
  {
    name: 'sign-in',
    path: '/sign-in',
    signedIn: false,
    looks: [EN, AR, DARK],
    ready: async (p, ar) => {
      await h1(p, 'Sign in to Almodeer', 'تسجيل الدخول إلى «المدير»', ar);
      await expect(p.getByRole('img').first()).toBeVisible();
    },
  },
  {
    name: 'plan',
    path: '/plan/schedule',
    signedIn: true,
    looks: [EN, AR, DARK],
    ready: async (p, ar) => {
      await h1(p, 'Schedule', 'الجدول الزمني', ar);
      await expect(p.getByText(SDD).first()).toBeVisible();
    },
  },
  {
    name: 'tasks-mine',
    path: '/run/tasks?view=mine',
    signedIn: true,
    looks: [EN, AR, DARK, PHONE],
    ready: async (p, ar) => {
      await h1(p, 'Tasks', 'المهام', ar);
      await expect(p.getByText('Hand over and close the project').first()).toBeVisible();
      await expect(p.getByRole('region', { name: ar ? 'ما يهم الآن' : 'What matters now' })).toBeVisible();
    },
  },
  {
    name: 'tasks-board',
    path: '/run/tasks?view=board',
    signedIn: true,
    looks: [EN],
    ready: async (p, ar) => {
      await h1(p, 'Tasks', 'المهام', ar);
      await expect(p.getByText(SDD).first()).toBeVisible();
    },
  },
  {
    name: 'overview',
    path: '/today',
    signedIn: true,
    looks: [EN, AR, DARK, PHONE],
    ready: async (p, ar) => {
      // Today as it first opens (the redesign): its title, the next step and the decisions.
      await expect(p.getByRole('heading', { level: 1, name: ar ? /^اليوم/ : /^Today/ })).toBeVisible();
      await expect(p.getByTestId('next-step')).toBeVisible();
      await expect(p.getByRole('heading', { name: ar ? 'بانتظار قرارك' : 'Waiting for your decision' })).toBeVisible();
    },
  },
  {
    name: 'documents',
    // The contract reading, as Documents showed it before the archive's Files became its first view (step 3h-a).
    path: '/plan/documents?view=reading',
    signedIn: true,
    looks: [EN],
    ready: async (p, ar) => {
      await h1(p, 'Documents', 'المستندات', ar);
      await expect(p.getByText('Contract · 4 pages · 38 passages')).toBeVisible();
    },
    // The day the reading ran: the day of the test run.
    mask: (p) => [p.getByText(/^Read on /)],
  },
  {
    name: 'plans',
    path: '/plan/plans',
    signedIn: true,
    looks: [EN],
    ready: async (p, ar) => {
      await h1(p, 'Charter and plans', 'الميثاق والخطط', ar);
      await expect(p.locator('a[href="/plan/plans/communication"]')).toBeVisible();
    },
    // The day the charter was approved: the day of the test run.
    mask: (p) => [p.getByText(/^Approved on /)],
  },
  {
    name: 'plan-charter',
    path: '/plan/plans/charter',
    signedIn: true,
    looks: [EN],
    ready: async (p, ar) => {
      await h1(p, 'Charter', 'ميثاق المشروع', ar);
      await expect(p.getByRole('heading', { level: 2 }).first()).toBeVisible();
    },
    mask: (p) => [p.getByText(/^Approved on /)],
  },
  {
    name: 'commitments',
    path: '/run/commitments',
    signedIn: true,
    looks: [EN],
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      // It opens on who waits on whom, at the reader.
      await expect(p.getByRole('button', { name: ar ? 'من ينتظر من' : 'Who waits on whom', pressed: true })).toBeVisible();
    },
  },
  {
    name: 'team',
    path: '/plan/team',
    signedIn: true,
    looks: [EN],
    ready: async (p, ar) => {
      await h1(p, 'Team and roles', 'الفريق والأدوار', ar);
      await expect(p.getByText('Dana Yassin').first()).toBeVisible();
    },
  },
  {
    name: 'stages',
    path: '/report/stages',
    signedIn: true,
    looks: [EN],
    ready: async (p, ar) => {
      await h1(p, 'Stages', 'المراحل', ar);
      await expect(p.getByText(ar ? /من \S+ جاهزة/ : /of \d+ ready/).first()).toBeVisible();
    },
  },
];

/**
 * Every one of the app's own faces (apps/app/src/theme/faces.web.ts) that draws a letter on the page has loaded; every
 * other face comes from fonts/fonts.conf. A face loads when a letter it is for is first written, so a page without Arabic
 * never loads the Arabic ones; one that failed would leave the text in a fallback face, and the page would still pass its
 * other checks.
 */
async function appFontsLoaded(page: Page) {
  const faces = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      const plain = (family: string) => family.trim().replace(/["']/g, '');
      const app = new Map(
        [...document.fonts].map((face) => {
          const ranges = face.unicodeRange.split(',').map((range) => range.trim().slice(2).split('-').map((x) => parseInt(x, 16)));
          return [plain(face.family), { loaded: face.status === 'loaded', has: (letter: number) => ranges.some(([first, last]) => letter >= first! && letter <= (last ?? first!)) }] as const;
        }),
      );
      const asked = new Set<string>();
      for (const el of document.querySelectorAll('body *')) {
        const text = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? '').join('').trim();
        if (!text || !el.checkVisibility()) continue;
        const families = getComputedStyle(el).fontFamily.split(',').map(plain);
        // The first that has the letter draws it. A face that isn't the app's may have any.
        for (const letter of new Set(text)) asked.add(families.find((family) => app.get(family)?.has(letter.codePointAt(0)!) ?? true) ?? '');
      }
      const ours = [...asked].filter((family) => app.has(family)).sort();
      return { asked: ours, missing: ours.filter((family) => !app.get(family)!.loaded) };
    });
  await expect.poll(async () => (await faces()).missing).toEqual([]);
  return (await faces()).asked;
}

/**
 * Draws every picture on the page again once it has decoded. React Native for Web shows an image as
 * a CSS background, and Chromium sometimes paints one while it is still decoding, a pixel lower or
 * narrower than when it paints it decoded (the sign-in logo did so on about one load in three).
 */
async function redrawImages(page: Page) {
  await page.evaluate(async () => {
    const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
    const pictures = [...document.querySelectorAll<HTMLElement>('[style*="background-image"]')].filter((el) => el.style.backgroundImage.startsWith('url('));
    const sources = pictures.map((el) => el.style.backgroundImage);
    for (const el of pictures) el.style.backgroundImage = 'none';
    await frames();
    pictures.forEach((el, i) => (el.style.backgroundImage = sources[i]!));
    await frames();
  });
}

// The demo as seeded, whatever other tests changed earlier in the run. The plan screens need a
// drafted plan set: the charter approved and the scope's second opinion waiting for answers. The
// Overview is opened once, so the people prompts it records exist before any picture is taken.
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await ensureReading(page.request);
  await preparePlanSet(page.request, { approve: ['charter'], challenge: ['scope'] });
  // The people prompts are recorded before any picture is taken, so every picture counts them (the
  // journeys check that opening Today records them).
  await trpc(page.request, 'people.refresh', { projectId: DEMO.project }, 'mutation');
  await page.goto('/today');
  await expect(page.getByTestId('next-step')).toBeVisible();
  await ctx.close();
});

for (const screen of SCREENS) {
  for (const look of screen.looks) {
    const name = `${screen.name}-${look.size}-${look.locale}-${look.appearance}`;
    test(name, async ({ browser }) => {
      const ctx = await browser.newContext({
        viewport: SIZES[look.size],
        deviceScaleFactor: 1,
        colorScheme: look.appearance,
        hasTouch: look.size === 'phone',
        isMobile: false,
        reducedMotion: 'reduce',
      });
      const page = await ctx.newPage();
      // The clock starts at NOW and runs on from there: animations read the time as it passes.
      await page.clock.install({ time: NOW });
      await presetLook(page, look.locale, look.appearance);
      if (screen.signedIn) await signInAs(page, USERS.layla.email, screen.path);
      else await page.goto(screen.path);
      const ar = look.locale === 'ar';
      await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
      await screen.ready(page, ar);
      // An Arabic page is set in IBM Plex Sans Arabic throughout, so its regular weight is always among them.
      const faces = await appFontsLoaded(page);
      if (ar) expect(faces).toContain('IBMPlexSansArabic_400Regular');
      await redrawImages(page);
      await expect(page).toHaveScreenshot(`${name}.png`, {
        ...TOLERANCE,
        animations: 'disabled',
        caret: 'hide',
        mask: screen.mask?.(page),
      });
      await ctx.close();
    });
  }
}

