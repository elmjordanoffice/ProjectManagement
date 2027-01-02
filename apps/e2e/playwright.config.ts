import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { PORT, SERVER_ENV } from './server-env';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * End-to-end runs use the built web app (`pnpm build:web`) served by the real server, against a
 * fresh database seeded with the demo organisation.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  globalSetup: './global-setup.ts',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    locale: 'en-GB',
    timezoneId: 'Asia/Riyadh',
    // A UTF-8 locale, as on a person's computer: without one, Chromium names a download with an Arabic name "download".
    launchOptions: { env: { ...process.env, LANG: process.env.LANG || 'C.UTF-8' } },
  },
  webServer: {
    command: 'pnpm --filter @almodeer/server exec tsx src/index.ts',
    url: `http://localhost:${PORT}/healthz`,
    reuseExistingServer: false,
    timeout: 60_000,
    cwd: path.resolve(here, '../..'),
    env: SERVER_ENV,
  },
  projects: [
    // The plan's journeys of work in sprints run in the third `sprints` project (below), on a database of their own.
    { name: 'journeys', testMatch: /(journeys|reading|plan|stage-said|startup|commitments|session)\.spec\.ts/, testIgnore: /agile-plan\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // The contract's journeys build on the reading and the approved plans that the journeys above walk
    // through from the demo as seeded. Files in a project run in name order, which would put living
    // before plan, reading and startup, so it is a second project of the same name: projects run in
    // the order listed, and --project=journeys runs both. A project dependency would not do: it runs
    // in full whatever file is asked for, and one failure in it skips every project after it.
    // Step 3b's journeys build on the approved plans and the contract's dates, so they run after living, in name order:
    // money.spec.ts (the budget, decisions and change requests), registers-drafting.spec.ts (drafting, gap checks, memory and
    // the plans drawn from the registers), then screens-registers.spec.ts (the register pages), which builds on what they leave.
    // Step 3c's custom reports (custom-reports.spec.ts) come first in name order, before the money journeys record acceptances;
    // the history question (journey C6, report-history.spec.ts) follows the contract's journeys, which send Payment request 1;
    // "Since you last looked" (journey C12, since.spec.ts) follows the others.
    { name: 'journeys', testMatch: /(living|money|registers-drafting|report-history|screens-registers|custom-reports|since)\.spec\.ts/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3c's report journeys (docs/reports-and-sponsor.md section 18.3) read the project as the reading and the contract's
    // dates leave it, with no acceptance recorded, which journey J2 above records. So they run on their own, on a fresh
    // database, and set up the rest they need themselves: `playwright test --project=reports`. Delivering the reports
    // (report-files.spec.ts: exports, templates and the live link) comes after preparing them, as a second project of the
    // same name, since it marks a milestone done that the report journeys read as late.
    { name: 'reports', testMatch: /\/reports\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'reports', testMatch: /\/report-files\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Last, what a manager does while Deputy is still writing (report-writing.spec.ts): it archives the project and restores it.
    { name: 'reports', testMatch: /\/report-writing\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Axe measures the settled page: entrance animations fade cards in, and text caught mid-fade reads as low contrast.
    { name: 'accessibility', testMatch: /accessibility\.spec\.ts/, use: { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' } },
    // Step 3c's journeys of the status and the sponsor (C8 to C11), with the accessibility of their screens. They make the
    // database afresh before they start, so they read the status exactly as seeded, whatever ran before them.
    { name: 'sponsor', testMatch: /sponsor\.spec\.ts/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3f-a's new projects, the suggested approach, the Organisation area and navigation by approach
    // (docs/delivery-and-agile.md section 22.3). They make the database afresh before they start, so they
    // begin from the demo seed, before any project is made, whatever ran before them.
    { name: 'projects', testMatch: /\/projects\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Who is on a project that is running: people and companies added, corrected and taken back on Team and roles (section 4.5 there), on
    // a database this file makes afresh, so it runs second under the same name.
    { name: 'projects', testMatch: /\/people\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // What the contract says, typed by the project manager in a project with no contract file, from the first deliverable to its
    // acceptance (docs/living-plans.md section 4.5). It makes the database afresh too, so it runs third under the same name.
    { name: 'projects', testMatch: /\/by-hand\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // A go-live that no work leads to yet, in both languages (docs/reports-and-sponsor.md section 6.3), on a project of its own and a
    // database this file makes afresh, so it runs fourth under the same name.
    { name: 'projects', testMatch: /\/go-live-waits\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // A new project before its first status, and the contract's milestones that no work leads to, in both languages (the same note's
    // sections 6.3 and 9.3), on a database this file makes afresh, so it runs fifth under the same name.
    { name: 'projects', testMatch: /\/first-status\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Somebody's first project, from Today without one to its Contract (docs/delivery-and-agile.md section 4.2), in both languages. Each
    // language begins on a database made afresh, so it runs last under the same name.
    { name: 'projects', testMatch: /\/newcomer\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3f-a's journeys of work in sprints (docs/delivery-and-agile.md section 22.3), on Wadi Ghaim refill app as its fixture
    // plays its history and its ceremonies through the server's routes. Each file makes the database afresh and plays the fixture
    // before it starts, and its journeys run in order, each building on what the one before leaves. The status, the charts and the
    // ceremonies (rituals.spec.ts: F12, F10 and the review and retrospective of F11) read the fixture as played; the backlog, the
    // board and the close of Sprint 4 (sprints.spec.ts: F7 to F9 and F11's close) come second, since closing Sprint 4 changes done
    // per sprint. Projects run in the order listed, so they are three projects of the same name; --project=sprints runs all three.
    { name: 'sprints', testMatch: /\/rituals\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'sprints', testMatch: /\/sprints\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3f-a's work in sprints in the plan (docs/delivery-and-agile.md sections 4.2, 5.3, 6.2, 7.1, 17.1, 17.5 and 17.8): the New
    // project sheet's details from the contract, the Schedule's lane of sprints, a phase that runs in sprints, laying out sprints,
    // the backlog's export, a client report's flagged parts and the plan set's releases. The file makes the database afresh and
    // plays the fixture before it starts, so it runs third under the same name, after the close of Sprint 4.
    { name: 'sprints', testMatch: /\/agile-plan\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3f-b's Jira import (docs/delivery-and-agile.md sections 16 and 22.3): the accessibility of the import sheet, then F14
    // with the CSV and F15 with the XML, on Wadi Ghaim refill app as its fixture plays it. The file makes the database afresh and
    // plays the fixture before each part, F15 on the database as it stood before F14, so it runs after `sprints`.
    { name: 'sprints-b', testMatch: /\/jira-import\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3f-b's continuous flow and converting (docs/delivery-and-agile.md section 22.3), on Jabal Sahr clinics booking, step 3c's
    // fixture project: F16 and F17 (flow.spec.ts) and F18 (convert.spec.ts). Each file makes the database afresh and the project
    // before it starts, so they read Jabal Sahr as made, whatever ran before them: `playwright test --project=flow`.
    { name: 'flow', testMatch: /\/(flow|convert)\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3h-a's archive (docs/knowledge-and-archive.md section 21.3): H1 to H7 (archive.spec.ts) on a database made afresh with the
    // seed and Qamar lab results app as its fixture plays it, then H8 to H11 (archived.spec.ts), which archive QLR, on the same database.
    // Projects run in the order listed, so they are two projects of the same name: `playwright test --project=archive`.
    { name: 'archive', testMatch: /\/archive\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'archive', testMatch: /\/archived\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3h-b's lessons across the organisation and the Library, then Ask (docs/knowledge-and-archive.md section 21.3):
    // knowledge.spec.ts (H12 to H16), on Qamar lab results app as its fixture plays it and its knowledge, with the Qamar patient
    // portal's registers confirmed, then ask.spec.ts (H17 to H20). Each file makes the database afresh before it starts. Projects
    // run in the order listed, so they are two projects of the same name: `playwright test --project=knowledge`.
    { name: 'knowledge', testMatch: /\/knowledge\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'knowledge', testMatch: /\/ask\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Phase 4a's foresight (docs/foresight.md section 14.3): F1, the progress history and the forecast's chances on the seeded
    // Qamar patient portal (forecast-chances.spec.ts), then What if's journey F4 (what-if.spec.ts), on a desktop and a
    // 390-wide phone, and the roles' journey F5 (foresight-roles.spec.ts). Each file makes the database afresh before it starts.
    // Projects run in the order listed, so they are two projects of the same name: `playwright test --project=foresight`.
    { name: 'foresight', testMatch: /\/forecast-chances\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'foresight', testMatch: /\/(what-if|foresight-roles)\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Phase 4b's rehearsal room, Not heard yet and the private review (docs/foresight.md section 14.3): F6 (rehearsal.spec.ts), F7
    // (not-heard.spec.ts) and F8 (private-review.spec.ts), on QPP. rehearsal.spec.ts makes the database afresh with the seed and Qamar lab
    // results app with its knowledge, so QPP is offered its lessons, and not-heard.spec.ts makes it afresh again before F7 and F8.
    // Projects run in the order listed, so they are projects of the same name: `playwright test --project=foresight-b`.
    { name: 'foresight-b', testMatch: /\/rehearsal\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'foresight-b', testMatch: /\/not-heard\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'foresight-b', testMatch: /\/private-review\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Phase 5c's portfolio (docs/closure-and-portfolio.md section 12.3): PF1 to PF3 on a database made afresh with the seed, Wadi Ghaim
    // refill app and Qamar lab results app with its knowledge, as `pnpm db:seed` leaves them: `playwright test --project=portfolio`.
    { name: 'portfolio', testMatch: /\/portfolio\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Phase 5b's benefits after go-live (docs/closure-and-portfolio.md section 12.3): M1 to M5 on Qamar lab results app with its benefits,
    // on a database the file makes afresh: `playwright test --project=benefits`.
    { name: 'benefits', testMatch: /\/benefits\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Phase 5a's closure pack (docs/closure-and-portfolio.md section 12.3): C1 to C3 (closure-pack.spec.ts), then C4 to C6
    // (closure-answer.spec.ts). Each file makes the database afresh and plays Qamar lab results app with its knowledge before it
    // starts. Projects run in the order listed, so they are two projects of the same name: `playwright test --project=closure`.
    { name: 'closure', testMatch: /\/closure-pack\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'closure', testMatch: /\/closure-answer\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // One Today across a person's projects (docs/one-today.md section 11.3): T1 and T3 (today-all.spec.ts), then T2 (today-all-roles.spec.ts).
    // Each file makes the database afresh with the seed, Wadi Ghaim refill app and Qamar lab results app with its knowledge and benefits,
    // as `pnpm db:seed` leaves them. Projects run in the order listed, so they are two projects of the same name: `playwright test --project=today-all`.
    { name: 'today-all', testMatch: /\/today-all\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'today-all', testMatch: /\/today-all-roles\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // One answer to each question on Today, Plan and Run (docs/architecture.md section 3.19): TA1 to TA6 on a database made afresh with
    // the seed, Wadi Ghaim refill app and Qamar lab results app with its knowledge: `playwright test --project=truth-a`.
    { name: 'truth-a', testMatch: /\/truth-a\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // What the pages of the truth-first work say (docs/architecture.md section 3.19), on a database the file makes afresh:
    // `playwright test --project=truth-b`.
    { name: 'truth-b', testMatch: /\/truth-b\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // The team's conversation (docs/conversation.md section 14.3) on QPP, on a database the file makes afresh, with the channel's ten
    // messages: `playwright test --project=conversation`.
    { name: 'conversation', testMatch: /\/conversation\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // How the app feels in the hand (docs/architecture.md section 7), and what somebody typed, on the demo as seeded: `playwright test --project=feel`.
    { name: 'feel', testMatch: /\/(feel|letters|press|typed)\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Then how a task, and any other record, opens while what it is read from is still on its way, on a database each file makes afresh.
    { name: 'feel', testMatch: /\/opened-(task|records)\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // And what an open page hears of what happens elsewhere, with two people side by side, on a database the file makes afresh.
    { name: 'feel', testMatch: /\/live\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // A picture that plays a project has minutes for that, and no press or wait in it may take them: what is missing is said after half a minute.
    { name: 'screenshots', testMatch: /screenshots\.spec\.ts/, use: { actionTimeout: 30_000, navigationTimeout: 30_000 } },
    // Visual regression (`pnpm --filter @almodeer/e2e visual`). It seeds the database afresh before its first picture.
    // Chromium sees only the fonts the app bundles (fonts/fonts.conf) and smooths text without hinting
    // or colour fringes, so a picture made on one Linux machine matches the same picture made on another.
    {
      name: 'visual',
      testMatch: /visual\.spec\.ts/,
      snapshotPathTemplate: '{testDir}/{testFilePath}-snapshots/{arg}-{platform}{ext}',
      use: {
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
        launchOptions: {
          env: { ...process.env, LANG: process.env.LANG || 'C.UTF-8', FONTCONFIG_FILE: path.join(here, 'fonts/fonts.conf') },
          args: ['--font-render-hinting=none', '--disable-lcd-text'],
        },
      },
    },
  ],
});
