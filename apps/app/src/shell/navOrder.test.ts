import { describe, expect, it } from 'vitest';
import { agileNav, type ApproachChoice, type ProjectRole } from '@almodeer/domain';
import { ALL_TODAY, isLanding, LANDING, isFirstPage, landingFor, mayOpen, namesOrganisation, needsProject, outsideProjects, PAGE_HREF, heldIn, phoneParent, PORTFOLIO, sectionFor, spaceHomeOf, spaceOf, spacesFor, todayHref, type NavFacts, type NavRole, type Section, type Space, type TodayFacts } from './navOrder';

const reads = { readsDocuments: true };
const readsNone = { readsDocuments: false };
const loading = { readsDocuments: null };

const ROLES: NavRole[] = ['manager', 'co_manager', 'team', 'sponsor', 'client_rep', 'vendor_rep', 'observer', 'none'];
const asRole = (role: NavRole): ProjectRole | null => (role === 'none' ? null : role);

/** Every page a role is offered, in the order of the spaces and their sub-pages. */
const pagesFor = (role: ProjectRole | null, facts: NavFacts) => spacesFor(role, facts).flatMap((s) => s.pages);

/** Each space a role is offered, with its sub-pages: "today" alone, or "plan: schedule, contract, …". */
const outline = (role: NavRole, facts: NavFacts = reads) =>
  spacesFor(asRole(role), facts).map((s) => (s.pages.length ? `${s.key}: ${s.pages.join(', ')}` : s.key));

/** The same with the pages that have a line of their own in the menu, and no others. */
const menu = (role: NavRole, facts: NavFacts = reads) => spacesFor(asRole(role), facts).map((s) => (s.lines.length ? `${s.key}: ${s.lines.join(', ')}` : s.key));

/**
 * docs/spaces-and-registers.md section 3.6, as far as it is built: each role's spaces in order, with
 * the sub-pages each holds for them, as the sidebar, the rail, the tab bar, the sub-page rows, each
 * space's home and the command palette all show them. The managers have every register page, empty or
 * not, the Budget and Decisions in Run; a team member and the sponsor have a register page only while
 * it holds an entry they may read, and Decisions only while a decision involves them (below). Contract
 * joins the team member's and the sponsor's rows once What we committed to is its first view.
 */
const BY_ROLE: Record<NavRole, string[]> = {
  // Report → Reports is the managers' always; Health and What the sponsor sees are theirs alone (decision E30; docs/reports-and-sponsor.md section 3).
  manager: ['today', 'plan: schedule, whatIf, contract, documents, scope, plans, budget, team, stakeholders, risks, rehearsal', 'run: tasks, commitments, notHeard, conversation, decisions, lessons', 'report: reports, sponsorView, stages, health'],
  co_manager: ['today', 'plan: schedule, whatIf, contract, documents, scope, plans, budget, team, stakeholders, risks, rehearsal', 'run: tasks, commitments, notHeard, conversation, decisions, lessons', 'report: reports, sponsorView, stages, health'],
  team: ['today', 'plan: schedule, documents, plans, team', 'run: tasks, commitments, conversation', 'report: stages'],
  // The sponsor is assigned no work, so their Run holds Commitments alone.
  sponsor: ['today', 'plan: schedule, documents, plans, team', 'run: commitments', 'report: stages'],
  // Of the stages a client or vendor would read one word, so Report comes with the first report sent to them.
  client_rep: ['today', 'plan: documents, team', 'run: commitments'],
  vendor_rep: ['today', 'plan: documents, team', 'run: commitments'],
  // No Run for an observer until step 3d gives them Meetings.
  observer: ['today', 'plan: documents, team', 'report: stages'],
  // Owners, admins and portfolio leads without a project role see readiness, so they have Stages too.
  none: ['today', 'plan: documents, team', 'report: stages'],
};

/** Where each role's space names and tabs lead: a space's own home where it has one, otherwise its page. */
const LEADS_TO: Record<NavRole, Partial<Record<Space, string>>> = {
  // Report's home answers with the status for those who read it in full (docs/reports-and-sponsor.md section 4).
  manager: { today: '/today', plan: '/plan', run: '/run', report: '/report' },
  co_manager: { today: '/today', plan: '/plan', run: '/run', report: '/report' },
  team: { today: '/today', plan: '/plan', run: '/run', report: '/report' },
  // Run's home answers with the work bar, which the sponsor reads, counted from dated reasons only. The sponsor's Today is their
  // own home. Their Report opens on the same page before a report is given to them as after.
  sponsor: { today: '/sponsor', plan: '/plan', run: '/run', report: '/report' },
  // A guest's Run holds their Commitments alone, and their party's list cannot say what has started.
  client_rep: { today: '/today', plan: '/plan', run: '/run/commitments' },
  vendor_rep: { today: '/today', plan: '/plan', run: '/run/commitments' },
  observer: { today: '/today', plan: '/plan', report: '/report' },
  none: { today: '/today', plan: '/plan', report: '/report/stages' },
};

describe('the four spaces, for each role (docs/spaces-and-registers.md section 3.6)', () => {
  it('give each role the spaces and sub-pages of the table, in order', () => {
    for (const role of ROLES) expect(outline(role), role).toEqual(BY_ROLE[role]);
  });

  it('offer a team member or the sponsor Decisions only while a decision involves them, and Budget and Changes to no one but the managers', () => {
    const involved = { ...reads, readsDecisions: true, registers: { log: true } };
    expect(outline('team', involved)).toEqual(['today', 'plan: schedule, documents, plans, team', 'run: tasks, commitments, conversation, decisions', 'report: stages']);
    expect(outline('sponsor', involved)).toEqual(['today', 'plan: schedule, documents, plans, team', 'run: commitments, decisions', 'report: stages']);
    expect(outline('team', { ...reads, readsDecisions: null })).toEqual(BY_ROLE.team);
    for (const role of ['client_rep', 'vendor_rep', 'observer', 'none'] as const) expect(outline(role, involved), role).toEqual(BY_ROLE[role]);
    expect(sectionFor('/run/decisions/abc')).toBe('decisions');
    expect(sectionFor('/run/lessons/table')).toBe('lessons');
    expect(sectionFor('/plan/scope/changes/abc')).toBe('scope');
    expect(phoneParent('/plan/scope/changes/abc', spacesFor('manager', reads), true)).toEqual({ kind: 'page', section: 'scope', href: '/plan/scope?view=changes' });
    expect(phoneParent('/run/decisions/abc', spacesFor('manager', reads), true)).toEqual({ kind: 'page', section: 'decisions', href: '/run/decisions' });
  });

  it('offer Reports to the managers always, and to everyone else who reads reports once one is sent or shared to them (step 3c)', () => {
    const sent = { ...reads, readsReports: true };
    const report = (role: ProjectRole | null, facts: NavFacts) => spacesFor(role, facts).find((s) => s.key === 'report');
    for (const role of ['team', 'sponsor', 'observer'] as const) {
      expect(report(role, sent)?.pages, role).toEqual(['reports', 'stages']);
      expect(report(role, { ...reads, readsReports: false })?.pages, role).toEqual(['stages']);
    }
    // A client's or vendor's Report is their reports and nothing else: it opens on them, and until one is sent no line leads to it.
    for (const role of ['client_rep', 'vendor_rep'] as const) {
      expect(report(role, sent), role).toMatchObject({ href: '/report/reports', home: false, pages: ['reports'] });
      for (const readsReports of [false, null]) expect(report(role, { ...reads, readsReports }), role).toBeUndefined();
      expect(phoneParent('/report/reports', spacesFor(role, sent)), role).toBeNull();
    }
    // The organisation's leaders without a project role read no report.
    expect(spacesFor(null, sent).find((s) => s.key === 'report')?.pages).toEqual(['stages']);
    expect(sectionFor('/report/reports/abc')).toBe('reports');
    expect(phoneParent('/report/reports/abc', spacesFor('manager', reads), true)).toEqual({ kind: 'page', section: 'reports', href: '/report/reports' });
  });

  it('lead each space to its home where it has one, and otherwise to its one page', () => {
    for (const role of ROLES) {
      const leads = Object.fromEntries(spacesFor(asRole(role), reads).map((s) => [s.key, s.href]));
      expect(leads, role).toEqual(LEADS_TO[role]);
      for (const s of spacesFor(asRole(role), reads)) expect(s.home, `${role}: ${s.key}`).toBe(s.href === '/plan' || s.href === '/run' || s.href === '/report');
    }
  });

  it('offer every page of a space in it and in no other, with Today a page of its own', () => {
    for (const role of ROLES) {
      const spaces = spacesFor(asRole(role), reads);
      for (const s of spaces) for (const page of s.pages) expect(spaceOf(page), `${role}: ${page}`).toBe(s.key);
      expect(spaces.filter((s) => s.pages.length === 0).map((s) => s.key), role).toEqual(['today']);
    }
  });

  it('never offer a page the role cannot use', () => {
    expect(pagesFor('sponsor', reads)).not.toContain('tasks');
    expect(pagesFor(null, reads)).not.toContain('commitments');
    for (const role of ['team', 'sponsor', 'client_rep', 'vendor_rep', 'observer', null] as const) {
      // The contract's dates and About the contract are the managers' (step 3a).
      expect(pagesFor(role, reads), String(role)).not.toContain('contract');
    }
    for (const role of ['client_rep', 'vendor_rep', 'observer', null] as const) {
      expect(pagesFor(role, reads)).not.toContain('schedule');
      expect(pagesFor(role, reads)).not.toContain('tasks');
      expect(pagesFor(role, reads)).not.toContain('plans');
    }
    expect(pagesFor('observer', reads)).not.toContain('commitments');
  });

  it('offer the Conversation to the managers and the team, and never to a guest, whatever their role', () => {
    for (const role of ROLES) expect(pagesFor(asRole(role), reads).includes('conversation'), role).toBe(role === 'manager' || role === 'co_manager' || role === 'team');
    for (const role of ['manager', 'co_manager', 'team'] as const) expect(pagesFor(role, { ...reads, readsChannel: false }), role).not.toContain('conversation');
  });

  it('offer Documents only to someone who can read the text of a document', () => {
    expect(outline('none', readsNone)).toEqual(['today', 'plan: team', 'report: stages']);
    expect(outline('client_rep', readsNone)).toEqual(['today', 'plan: team', 'run: commitments']);
    expect(pagesFor('team', readsNone)).not.toContain('documents');
    // The managers add the documents and read every one, whatever has loaded.
    expect(pagesFor('manager', readsNone)).toContain('documents');
    // While the documents load, roles that normally read them keep the link, so the list does not jump.
    expect(pagesFor('client_rep', loading)).toContain('documents');
    expect(pagesFor(null, loading)).not.toContain('documents');
  });

  it('keep the spaces in one order for everyone, with Today first', () => {
    const order: Space[] = ['today', 'plan', 'run', 'report'];
    for (const role of ROLES) {
      const keys = spacesFor(asRole(role), reads).map((s) => s.key);
      expect(keys[0]).toBe('today');
      expect(keys).toEqual(order.filter((k) => keys.includes(k)));
    }
  });

  it('land everyone on Today, and the sponsor on their own home in its place', () => {
    expect(LANDING).toBe('/today');
    for (const role of ROLES) expect(landingFor(asRole(role)), role).toBe(role === 'sponsor' ? '/sponsor' : '/today');
    expect(isLanding('/sponsor')).toBe(true);
    expect(isLanding('/report')).toBe(false);
  });

  it('land the organisation’s owners, admins and portfolio leads with no role on the project on the portfolio (E125), and everyone else as their role does', () => {
    for (const org of ['owner', 'admin', 'portfolio_lead'] as const) {
      expect(landingFor(null, org), org).toBe('/organisation/projects');
      // A leader who holds a role on the project lands as that role does.
      expect(landingFor('manager', org), org).toBe('/today');
      expect(landingFor('sponsor', org), org).toBe('/sponsor');
    }
    for (const org of ['member', 'guest'] as const) expect(landingFor(null, org), org).toBe('/today');
  });
});

describe('Today across a person’s projects (docs/one-today.md sections 4.1 and 4.2)', () => {
  const all: TodayFacts = { offered: true, scope: 'all', sponsorOnly: false };
  const one: TodayFacts = { offered: true, scope: 'project', sponsorOnly: false };
  const notOffered: TodayFacts = { offered: false, scope: 'all', sponsorOnly: false };

  it('opens All my projects while it is offered and chosen, whatever the role on the project open', () => {
    expect(ALL_TODAY).toBe('/today/all');
    for (const role of ROLES) expect(todayHref(asRole(role), all, 'p1'), role).toBe('/today/all');
    // The leaders with roles on two or more projects land there too once they chose it; with no role on the project open and no All my projects, on the portfolio.
    expect(landingFor(null, 'owner', all)).toBe('/today/all');
    expect(landingFor(null, 'owner', notOffered)).toBe('/organisation/projects');
  });

  it('opens the project open’s Today once a project is chosen, as before', () => {
    for (const role of ROLES) expect(todayHref(asRole(role), one, 'p1'), role).toBe(role === 'sponsor' ? '/sponsor?project=p1' : '/today');
    expect(landingFor('manager', 'member', one, 'p1')).toBe('/today');
    expect(landingFor(null, 'portfolio_lead', one, 'p1')).toBe('/organisation/projects');
  });

  it('leaves Today as it was for someone with one project, whatever the scope kept', () => {
    for (const role of ROLES) expect(todayHref(asRole(role), notOffered, 'p1'), role).toBe(role === 'sponsor' ? '/sponsor' : '/today');
    for (const role of ROLES) expect(landingFor(asRole(role), 'member', notOffered, 'p1'), role).toBe(role === 'sponsor' ? '/sponsor' : '/today');
  });

  it('gives a sponsor of every project they hold their short list as All my projects (E134)', () => {
    const sponsor: TodayFacts = { offered: true, scope: 'all', sponsorOnly: true };
    expect(todayHref('sponsor', sponsor, 'p1')).toBe('/sponsor');
    expect(landingFor('sponsor', 'member', sponsor, 'p1')).toBe('/sponsor');
  });

  it('counts All my projects as a Today, with no way back over it on a phone', () => {
    expect(isLanding('/today/all')).toBe(true);
    expect(sectionFor('/today/all')).toBe('today');
    expect(phoneParent('/today/all', spacesFor('manager', reads))).toBeNull();
  });
});

describe('the lines of the menu (docs/spaces-and-registers.md section 3.3)', () => {
  it('are the pages that stand in no other one, in the order of the spaces', () => {
    for (const role of ['manager', 'co_manager'] as const) {
      expect(menu(role), role).toEqual(['today', 'plan: schedule, contract, scope, plans, budget, team, risks', 'run: tasks, commitments, conversation, decisions', 'report: reports, stages, health']);
    }
    // Whoever reads no Contract has Documents as a line of its own.
    expect(menu('team')).toEqual(['today', 'plan: schedule, documents, plans, team', 'run: tasks, commitments, conversation', 'report: stages']);
    expect(menu('client_rep')).toEqual(['today', 'plan: documents, team', 'run: commitments']);
    expect(menu('none')).toEqual(BY_ROLE.none);
  });

  it('hold the lessons in Decisions, and give them a line of their own for whoever reads them and no decision', () => {
    const run = (readsDecisions: boolean | null, lessons: boolean) => spacesFor('team', { ...reads, readsDecisions, registers: { log: readsDecisions === true, lessons } }).find(({ key }) => key === 'run')!;
    expect(run(true, true)).toMatchObject({ pages: ['tasks', 'commitments', 'conversation', 'decisions', 'lessons'], lines: ['tasks', 'commitments', 'conversation', 'decisions'] });
    expect(run(false, true)).toMatchObject({ pages: ['tasks', 'commitments', 'conversation', 'lessons'], lines: ['tasks', 'commitments', 'conversation', 'lessons'] });
    expect(run(true, false).pages).not.toContain('lessons');
    // While either loads, nothing is offered that may turn out empty.
    expect(run(null, false).pages).toEqual(['tasks', 'commitments', 'conversation']);
  });

  it('leave no page without a way to it: each has a line, or stands in one that has', () => {
    const everything = { ...reads, readsDecisions: true, readsReports: true, registers: Object.fromEntries(['deliverables', 'benefits', 'risks', 'raid', 'register', 'communication', 'log', 'lessons', 'responsibilities'].map((view) => [view, true])) };
    for (const role of ROLES) {
      for (const { key, pages, lines } of spacesFor(asRole(role), everything)) {
        for (const page of pages) expect(lines, `${role}: ${key}: ${page}`).toContain(heldIn(page, pages)?.in ?? page);
      }
    }
  });

  it('offer the rehearsal room, What if…, what no word has come on and what the sponsor sees to the managers alone', () => {
    for (const page of ['rehearsal', 'whatIf', 'notHeard', 'sponsorView'] as const) for (const role of ROLES) expect(pagesFor(asRole(role), reads).includes(page), `${role}: ${page}`).toBe(role === 'manager' || role === 'co_manager');
  });
});

describe('the pages of registers (docs/spaces-and-registers.md sections 3.3 and 3.6)', () => {
  const none = { deliverables: false, changes: false, benefits: false, risks: false, raid: false, issues: false, assumptions: false, dependencies: false, register: false, communication: false, log: false, lessons: false, responsibilities: false };
  const plan = (role: NavRole, registers: NavFacts['registers']) => spacesFor(asRole(role), { ...reads, registers }).find((s) => s.key === 'plan')!.pages;
  const run = (role: NavRole, registers: NavFacts['registers']) => spacesFor(asRole(role), { ...reads, registers }).find((s) => s.key === 'run')!.pages;

  it('offer the managers every register page, empty or not, and while the views still load', () => {
    for (const role of ['manager', 'co_manager'] as const) {
      expect(plan(role, none)).toEqual(['schedule', 'whatIf', 'contract', 'documents', 'scope', 'plans', 'budget', 'team', 'stakeholders', 'risks', 'rehearsal']);
      expect(run(role, none)).toEqual(expect.arrayContaining(['decisions', 'lessons']));
      expect(run(role, null)).toEqual(run(role, none));
      expect(plan(role, null)).toEqual(plan(role, none));
    }
  });

  it('offer a team member only the pages with a view that holds an entry they own or are named in, and never the stakeholder register', () => {
    // Yousef owns a risk and a dependency, is named in a lesson and a message, and holds R on a deliverable.
    const yousef = { ...none, risks: true, raid: true, dependencies: true, lessons: true, communication: true, responsibilities: true, deliverables: true };
    expect(plan('team', yousef)).toEqual(['schedule', 'documents', 'scope', 'plans', 'team', 'stakeholders', 'risks']);
    expect(run('team', yousef)).toContain('lessons');
    // The server never says a team member reads a stakeholder row; even if it did, the register is not theirs (decision E37).
    expect(plan('team', { ...none, register: true })).toEqual(['schedule', 'documents', 'plans', 'team']);
    expect(plan('team', none)).toEqual(['schedule', 'documents', 'plans', 'team']);
    // While the views load, nothing is offered that may turn out empty.
    expect(plan('team', null)).toEqual(['schedule', 'documents', 'plans', 'team']);
    for (const registers of [none, null]) expect(run('team', registers)).not.toContain('lessons');
  });

  it('offer the sponsor the pages with a confirmed entry, the stakeholder register through the shared view', () => {
    expect(plan('sponsor', { ...none, register: true })).toEqual(['schedule', 'documents', 'plans', 'team', 'stakeholders']);
    expect(plan('sponsor', { ...none, benefits: true, risks: true, raid: true })).toEqual(['schedule', 'documents', 'scope', 'plans', 'team', 'risks']);
  });

  it('never offer a register page to a client, a vendor, an observer or a leader without a project role, whatever they could read', () => {
    const all = Object.fromEntries(Object.keys(none).map((k) => [k, true]));
    for (const role of ['client_rep', 'vendor_rep', 'observer', 'none'] as const) {
      for (const page of ['scope', 'risks', 'stakeholders', 'decisions', 'lessons'] as const) expect(pagesFor(asRole(role), { ...reads, readsDecisions: true, registers: all }), `${role}: ${page}`).not.toContain(page);
    }
  });
});

describe('where a path belongs', () => {
  it('gives every page one home, inside its space', () => {
    const prefix: Record<Space, string> = { today: '/today', plan: '/plan/', run: '/run/', report: '/report/' };
    for (const [section, href] of Object.entries(PAGE_HREF) as [Section, string][]) {
      // The sponsor's home is their Today, at an address of its own (docs/reports-and-sponsor.md section 3).
      expect(section === 'sponsorHome' ? href === '/sponsor' : href.startsWith(prefix[spaceOf(section)]), section).toBe(true);
      expect(sectionFor(href)).toBe(section);
    }
    expect(new Set(Object.values(PAGE_HREF)).size).toBe(Object.keys(PAGE_HREF).length);
  });

  it('matches a page and the pages under it, and nothing else', () => {
    expect(sectionFor('/plan/schedule')).toBe('schedule');
    expect(sectionFor('/plan/documents/abc')).toBe('documents');
    expect(sectionFor('/plan/plans/charter')).toBe('plans');
    expect(sectionFor('/today/brief/1')).toBe('today');
    expect(sectionFor('/plan')).toBeNull();
    expect(sectionFor('/plan/schedules')).toBeNull();
    expect(sectionFor('/invite/123')).toBeNull();
  });

  it('puts every page in one space', () => {
    expect(spaceOf('today')).toBe('today');
    for (const s of ['schedule', 'contract', 'scope', 'risks', 'team', 'stakeholders', 'budget', 'plans', 'documents'] as const) expect(spaceOf(s)).toBe('plan');
    expect(spaceOf('tasks')).toBe('run');
    expect(spaceOf('commitments')).toBe('run');
    for (const s of ['decisions', 'lessons'] as const) expect(spaceOf(s)).toBe('run');
    expect(spaceOf('stages')).toBe('report');
  });

  it('knows a space’s home from its path', () => {
    expect(spaceHomeOf('/plan')).toBe('plan');
    expect(spaceHomeOf('/run')).toBe('run');
    expect(spaceHomeOf('/plan/schedule')).toBeNull();
    expect(spaceHomeOf('/report')).toBe('report');
    expect(spaceHomeOf('/report/stages')).toBeNull();
  });
});

describe('on a phone', () => {
  it('gives every pushed screen a back button to the screen it came from, and a tab’s own screen none', () => {
    const manager = spacesFor('manager', reads);
    expect(phoneParent('/today', manager)).toBeNull();
    expect(phoneParent('/plan', manager)).toBeNull();
    expect(phoneParent('/run', manager)).toBeNull();
    expect(phoneParent('/report', manager)).toBeNull();
    expect(phoneParent('/report/stages', manager)).toEqual({ kind: 'space', space: 'report', href: '/report' });
    expect(phoneParent('/report/health', manager)).toEqual({ kind: 'space', space: 'report', href: '/report' });
    expect(phoneParent('/report/stages', spacesFor('sponsor', reads))).toEqual({ kind: 'space', space: 'report', href: '/report' });
    expect(phoneParent('/sponsor', spacesFor('sponsor', reads))).toBeNull();
    expect(phoneParent('/plan/schedule', manager)).toEqual({ kind: 'space', space: 'plan', href: '/plan' });
    expect(phoneParent('/plan/contract', manager)).toEqual({ kind: 'space', space: 'plan', href: '/plan' });
    expect(phoneParent('/run/commitments', manager)).toEqual({ kind: 'space', space: 'run', href: '/run' });
    expect(phoneParent('/plan/documents/abc', manager)).toEqual({ kind: 'page', section: 'documents', href: '/plan/documents' });
    // The rehearsal room, What if… and the sponsor's view are opened from another page's head: each goes back there, and an earlier rehearsal to the room.
    expect(phoneParent('/plan/rehearsal', manager)).toEqual({ kind: 'page', section: 'risks', href: '/plan/risks' });
    expect(phoneParent('/plan/rehearsal/abc', manager)).toEqual({ kind: 'page', section: 'rehearsal', href: '/plan/rehearsal' });
    expect(phoneParent('/plan/what-if', manager)).toEqual({ kind: 'page', section: 'schedule', href: '/plan/schedule' });
    expect(phoneParent('/report/sponsor', manager)).toEqual({ kind: 'page', section: 'reports', href: '/report/reports' });
    expect(sectionFor('/plan/rehearsals')).toBeNull();
    // A view goes back to the space, as the page it is a view of does.
    expect(phoneParent('/plan/documents', manager)).toEqual({ kind: 'space', space: 'plan', href: '/plan' });
    expect(phoneParent('/plan/stakeholders', manager)).toEqual({ kind: 'space', space: 'plan', href: '/plan' });
    // An outgoing document goes back to the view that lists it, not to the sources.
    expect(phoneParent('/plan/documents/outgoing/abc', manager, true)).toEqual({ kind: 'page', section: 'documents', href: '/plan/documents?view=outgoing' });
    expect(phoneParent('/plan/documents/outgoing/abc', spacesFor('client_rep', reads), false)).toEqual({ kind: 'page', section: 'documents', href: '/plan/documents?view=sent' });
    // A closure pack goes back to Closing for its managers, and to Reports' Sent view for the party and the sponsor who read it there.
    expect(phoneParent('/report/stages/closure/abc', manager, true)).toEqual({ kind: 'page', section: 'stages', href: '/report/stages' });
    expect(phoneParent('/report/stages/closure/abc', spacesFor('client_rep', reads), false)).toEqual({ kind: 'page', section: 'reports', href: '/report/reports?view=sent' });
    expect(phoneParent('/report/stages/closure/abc', spacesFor('sponsor', reads), false)).toEqual({ kind: 'page', section: 'reports', href: '/report/reports?view=sent' });
    expect(phoneParent('/plan/documents/review', manager, true)).toEqual({ kind: 'page', section: 'documents', href: '/plan/documents' });
    expect(phoneParent('/plan/plans/charter', manager)).toEqual({ kind: 'page', section: 'plans', href: '/plan/plans' });
    expect(phoneParent('/plan/team/party', manager)).toEqual({ kind: 'page', section: 'team', href: '/plan/team' });
    expect(phoneParent('/today/brief/1', manager)).toEqual({ kind: 'space', space: 'today', href: '/today' });
    expect(phoneParent('/settings', manager)).toEqual({ kind: 'space', space: 'today', href: '/today' });
    expect(phoneParent('/settings/project', manager)).toEqual({ kind: 'space', space: 'today', href: '/today' });
    // The sponsor's Run holds Commitments alone but opens on its home, which answers with the work bar.
    expect(phoneParent('/run/commitments', spacesFor('sponsor', reads))).toEqual({ kind: 'space', space: 'run', href: '/run' });
    // A client's Run is their Commitments page itself.
    expect(phoneParent('/run/commitments', spacesFor('client_rep', reads))).toBeNull();
    expect(phoneParent('/invite/1', manager)).toBeNull();
  });

  it('puts every page with a line two taps from the tab bar: its tab, then its tile on the space’s home; one that stands in another is one more', () => {
    for (const role of ROLES) {
      for (const s of spacesFor(asRole(role), reads)) {
        for (const page of s.pages) {
          const held = heldIn(page, s.pages);
          // The tab opens the space's home, which lists the page; or, for a space without a home, the page itself.
          const taps = s.home ? (s.lines.includes(page) ? 2 : held && s.lines.includes(held.in) ? 3 : Infinity) : s.href === PAGE_HREF[page] ? 1 : Infinity;
          expect(taps, `${role}: ${page}`).toBeLessThanOrEqual(held ? 3 : 2);
          const back = held?.as === 'opens' ? { kind: 'page', section: held.in, href: PAGE_HREF[held.in] } : { kind: 'space', space: s.key, href: s.href };
          expect(phoneParent(PAGE_HREF[page], spacesFor(asRole(role), reads)), `${role}: ${page}`).toEqual(s.home ? back : null);
        }
      }
    }
  });
});

/**
 * Navigation follows the approach (docs/delivery-and-agile.md sections 3.3 and 3.4): agileNav decides
 * what each person is offered, and every place the navigation shows agrees with it. A Step by step
 * project, or one whose approach is not chosen, offers no Backlog and no Sprint to anyone.
 */
describe('Backlog and Sprint, by approach and by role', () => {
  const who = (role: ProjectRole | null, more: Partial<{ teamLead: boolean; productOwner: boolean; sharedWithParty: boolean }> = {}) => ({
    role,
    teamLead: false,
    productOwner: false,
    sharedWithParty: false,
    ...more,
  });
  const facts = (choice: ApproachChoice, role: ProjectRole | null, more: Parameters<typeof who>[1] = {}, phaseInSprints = true): NavFacts => ({
    readsDocuments: true,
    agile: agileNav(choice, who(role, more), { phaseInSprints }),
  });
  const agilePages = (choice: ApproachChoice, role: NavRole, more: Parameters<typeof who>[1] = {}, phaseInSprints = true) =>
    pagesFor(asRole(role), facts(choice, asRole(role), more, phaseInSprints)).filter((p) => p === 'backlog' || p === 'sprint');

  it('a step-by-step project offers neither to any role, whatever its facts say', () => {
    for (const role of ROLES) expect(agilePages('step_by_step', role, { teamLead: true, productOwner: true, sharedWithParty: true }), role).toEqual([]);
    // While the approach is loading, nothing of either is shown.
    for (const role of ROLES) expect(pagesFor(asRole(role), { readsDocuments: true, agile: null }).filter((p) => p === 'backlog' || p === 'sprint'), role).toEqual([]);
  });

  it('in continuous flow, the managers, the team and the sponsor are offered Backlog and Flow, first in Run, and never Sprint (section 3.3)', () => {
    const flowPages = (role: NavRole) => pagesFor(asRole(role), facts('flow', asRole(role), {}, false)).filter((p) => p === 'backlog' || p === 'sprint' || p === 'flow');
    for (const role of ['manager', 'co_manager', 'team', 'sponsor'] as const) expect(flowPages(role), role).toEqual(['backlog', 'flow']);
    for (const role of ['observer', 'none', 'client_rep', 'vendor_rep'] as const) expect(flowPages(role), role).toEqual([]);
    const run = spacesFor('manager', facts('flow', 'manager', {}, false)).find((s) => s.key === 'run')!;
    expect(run.pages).toEqual(['flow', 'tasks', 'commitments', 'notHeard', 'conversation', 'decisions', 'lessons']);
    // On a project in sprints or step by step, no role is offered Flow.
    for (const choice of ['sprints', 'mixed', 'step_by_step'] as const) {
      for (const role of ROLES) expect(pagesFor(asRole(role), facts(choice, asRole(role))).includes('flow'), `${choice} ${role}`).toBe(false);
    }
  });

  it('on a project in sprints, the managers, the team and the sponsor are offered both; observers and leaders without a role neither', () => {
    for (const role of ['manager', 'co_manager', 'team', 'sponsor'] as const) expect(agilePages('sprints', role), role).toEqual(['backlog', 'sprint']);
    for (const role of ['observer', 'none'] as const) expect(agilePages('sprints', role), role).toEqual([]);
  });

  it('a client or vendor representative is offered Backlog once an item is shared with their party, and never Sprint', () => {
    for (const role of ['client_rep', 'vendor_rep'] as const) {
      expect(agilePages('sprints', role), role).toEqual([]);
      expect(agilePages('sprints', role, { sharedWithParty: true }), role).toEqual(['backlog']);
    }
  });

  it('a Mixed project offers Backlog at once and Sprint once a phase runs in sprints', () => {
    expect(agilePages('mixed', 'manager', {}, false)).toEqual(['backlog']);
    expect(agilePages('mixed', 'manager', {}, true)).toEqual(['backlog', 'sprint']);
  });

  it('places Backlog beside the Schedule and Sprint first in Run', () => {
    expect(outline('manager', facts('sprints', 'manager'))).toEqual([
      'today',
      'plan: schedule, whatIf, backlog, contract, documents, scope, plans, budget, team, stakeholders, risks, rehearsal',
      'run: sprint, tasks, commitments, notHeard, conversation, decisions, lessons',
      'report: reports, sponsorView, stages, health',
    ]);
    expect(outline('team', facts('sprints', 'team'))).toEqual(['today', 'plan: schedule, backlog, documents, plans, team', 'run: sprint, tasks, commitments, conversation', 'report: stages']);
    expect(outline('sponsor', facts('sprints', 'sponsor'))).toEqual(['today', 'plan: schedule, backlog, documents, plans, team', 'run: sprint, commitments', 'report: stages']);
    expect(outline('client_rep', facts('sprints', 'client_rep', { sharedWithParty: true }))).toEqual(['today', 'plan: backlog, documents, team', 'run: commitments']);
    expect(outline('client_rep', facts('sprints', 'client_rep'))).toEqual(BY_ROLE.client_rep);
    expect(outline('observer', facts('sprints', 'observer'))).toEqual(BY_ROLE.observer);
    expect(PAGE_HREF.backlog).toBe('/plan/backlog');
    expect(PAGE_HREF.sprint).toBe('/run/sprint');
    expect(spaceOf('backlog')).toBe('plan');
    expect(spaceOf('sprint')).toBe('run');
  });

  it('places a release’s page, the next sprint’s plan, a past sprint, its review and its retrospective under their pages, each going back to its page on a phone', () => {
    const manager = spacesFor('manager', facts('sprints', 'manager'));
    expect(sectionFor('/plan/backlog/releases/1')).toBe('backlog');
    for (const path of ['/run/sprint/next', '/run/sprint/3', '/run/sprint/4/review', '/run/sprint/4/retrospective']) {
      expect(sectionFor(path), path).toBe('sprint');
      expect(phoneParent(path, manager), path).toEqual({ kind: 'page', section: 'sprint', href: '/run/sprint' });
    }
    expect(phoneParent('/plan/backlog/releases/1', manager)).toEqual({ kind: 'page', section: 'backlog', href: '/plan/backlog' });
    expect(phoneParent('/run/sprint', manager)).toEqual({ kind: 'space', space: 'run', href: '/run' });
  });

  it('gives the sponsor Sprint and Board without the stand-up or the retrospective, and the team lead the running of the sprints', () => {
    expect(agileNav('sprints', who('sponsor'), { phaseInSprints: true }).sprint).toMatchObject({ views: ['sprint', 'board'], runs: false, move: 'none', review: 'read', retrospective: false });
    expect(agileNav('sprints', who('team'), { phaseInSprints: true }).sprint).toMatchObject({ views: ['sprint', 'board', 'standup'], runs: false, move: 'own', retrospective: true });
    expect(agileNav('sprints', who('team', { teamLead: true }), { phaseInSprints: true }).sprint).toMatchObject({ runs: true, move: 'any', review: 'record' });
  });
});

/**
 * Gate 3f-a, item 7 (docs/delivery-and-agile.md sections 3.3 and 3.4): each person of the demo, signed
 * in on each project, with the facts projects.get gives them, against the table of section 3.4. The
 * sidebar, the rail and the tab bar draw the spaces spacesFor gives, and each space's home, the phone's and
 * tablet's sub-page rows and the command palette's "Go to" list their pages, so one check covers every place. agileNav's answer is what each page then offers inside.
 */
describe('gate item 7: each role on each project, against section 3.4', () => {
  type Person = { who: string; role: ProjectRole | null; teamLead?: boolean; productOwner?: boolean; sharedWithParty?: boolean };
  const facts = (choice: ApproachChoice, p: Person, phaseInSprints: boolean): NavFacts => ({
    readsDocuments: true,
    readsDecisions: true,
    readsReports: true,
    agile: agileNav(choice, { role: p.role, teamLead: !!p.teamLead, productOwner: !!p.productOwner, sharedWithParty: !!p.sharedWithParty }, { phaseInSprints }),
  });
  /** Where Backlog and Sprint show for a person: in each space's sub-pages. */
  const places = (choice: ApproachChoice, p: Person, phaseInSprints = true) => {
    const f = facts(choice, p, phaseInSprints);
    const spaces = spacesFor(p.role, f);
    const inSpaces = spaces.flatMap((s) => s.pages.filter((x) => x === 'backlog' || x === 'sprint').map((x) => `${s.key}: ${x}`));
    return { inSpaces, nav: f.agile! };
  };

  // The Qamar patient portal: Step by step. Its people, by their roles there, and the organisation's leaders without one.
  const QAMAR: Person[] = [
    { who: 'Layla Haddad', role: 'manager' },
    { who: 'Hana Aziz', role: 'co_manager' },
    { who: 'Yousef Karim', role: 'team' },
    { who: 'Omar Saleh', role: 'sponsor' },
    { who: 'Salma Rahman', role: 'client_rep' },
    { who: 'Rami Aoun', role: 'vendor_rep' },
    { who: 'an observer', role: 'observer' },
    { who: 'Faris Nasser, Maha Qasim, Noura Al-Faisal', role: null },
  ];

  it('offers no role on the Qamar patient portal Backlog, Sprint or the sprint lane, in any place', () => {
    for (const p of QAMAR) {
      const got = places('step_by_step', { ...p, teamLead: true, productOwner: true, sharedWithParty: true });
      expect(got, p.who).toMatchObject({ inSpaces: [], nav: { backlog: null, sprint: null, sprintLane: false, tasksBoard: true } });
    }
  });

  it('offers each person on Wadi Ghaim refill app what section 3.4 sets, the same in every place', () => {
    const backlogEvery = ['backlog', 'epics', 'releases'];
    const sprintEvery = ['sprint', 'board', 'standup'];
    const table: { person: Person; inSpaces: string[]; backlog: object | null; sprint: object | null }[] = [
      // Project manager: every view; orders, adds, shares; plans, starts and closes sprints; records reviews and retrospectives.
      { person: { who: 'Layla Haddad', role: 'manager' }, inSpaces: ['plan: backlog', 'run: sprint'], backlog: { views: backlogEvery, order: true, add: ['story', 'bug', 'task'], share: true, sharedOnly: false }, sprint: { views: sprintEvery, runs: true, move: 'any', review: 'record', retrospective: true } },
      // Co-manager: as the project manager, but does not share.
      { person: { who: 'Hana Aziz', role: 'co_manager' }, inSpaces: ['plan: backlog', 'run: sprint'], backlog: { views: backlogEvery, order: true, add: ['story', 'bug', 'task'], share: false }, sprint: { views: sprintEvery, runs: true, move: 'any', review: 'record' } },
      // Team lead, a team member: orders, adds, estimates; runs the sprints and moves any item.
      { person: { who: 'Yousef Karim', role: 'team', teamLead: true }, inSpaces: ['plan: backlog', 'run: sprint'], backlog: { views: backlogEvery, order: true, add: ['story', 'bug', 'task'], estimates: true, share: false }, sprint: { views: sprintEvery, runs: true, move: 'any', review: 'record', retrospective: true } },
      // Team member: reads the backlog and adds a bug; moves their own items, answers the stand-up, reads reviews, adds retrospective notes.
      { person: { who: 'Lina Farouk', role: 'team' }, inSpaces: ['plan: backlog', 'run: sprint'], backlog: { views: backlogEvery, order: false, add: ['bug'], share: false }, sprint: { views: sprintEvery, runs: false, move: 'own', review: 'read', retrospective: true, accept: false } },
      // Sponsor: reads every view; Sprint and Board, read-only, reviews read; no Stand-up and no retrospective.
      { person: { who: 'Omar Saleh', role: 'sponsor' }, inSpaces: ['plan: backlog', 'run: sprint'], backlog: { views: backlogEvery, order: false, add: [], share: false }, sprint: { views: ['sprint', 'board'], runs: false, move: 'none', review: 'read', retrospective: false, accept: false } },
      // The client's product owner: Backlog and Releases with their party's items and estimates, which they order; no Sprint.
      { person: { who: 'Reem Khatib', role: 'client_rep', productOwner: true, sharedWithParty: true }, inSpaces: ['plan: backlog'], backlog: { views: ['backlog', 'releases'], sharedOnly: true, estimates: true, order: true, add: [], share: false }, sprint: null },
      // An observer, and the organisation's leaders without a project role: neither.
      { person: { who: 'an observer', role: 'observer' }, inSpaces: [], backlog: null, sprint: null },
      { person: { who: 'Faris Nasser, Maha Qasim, Noura Al-Faisal', role: null }, inSpaces: [], backlog: null, sprint: null },
    ];
    for (const row of table) {
      const got = places('mixed', row.person);
      expect(got.inSpaces, row.person.who).toEqual(row.inSpaces);
      if (row.backlog) expect(got.nav.backlog, row.person.who).toMatchObject(row.backlog);
      else expect(got.nav.backlog, row.person.who).toBeNull();
      if (row.sprint) expect(got.nav.sprint, row.person.who).toMatchObject(row.sprint);
      else expect(got.nav.sprint, row.person.who).toBeNull();
    }
    // A client or vendor representative who is not the product owner reads their party's items without estimates.
    expect(places('mixed', { who: 'a vendor representative', role: 'vendor_rep', sharedWithParty: true }).nav.backlog).toMatchObject({ views: ['backlog', 'releases'], sharedOnly: true, estimates: false, order: false });
    // The product owner on our side orders and accepts.
    expect(places('mixed', { who: 'a product owner on our side', role: 'team', productOwner: true }).nav).toMatchObject({ backlog: { order: true, add: ['story', 'bug', 'task'] }, sprint: { accept: true, runs: false } });
  });

  it('keeps each space’s home and its sub-page rows to the same pages, two taps from the tab bar, on Wadi Ghaim', () => {
    for (const p of [{ who: 'Layla Haddad', role: 'manager' as const }, { who: 'Lina Farouk', role: 'team' as const }, { who: 'Omar Saleh', role: 'sponsor' as const }]) {
      const spaces = spacesFor(p.role, facts('mixed', p, true));
      const plan = spaces.find((s) => s.key === 'plan')!;
      const run = spaces.find((s) => s.key === 'run')!;
      expect(plan, p.who).toMatchObject({ home: true, href: '/plan' });
      expect(plan.lines.indexOf('backlog'), p.who).toBe(plan.lines.indexOf('schedule') + 1);
      expect(run, p.who).toMatchObject({ home: true, href: '/run' });
      expect(run.pages[0], p.who).toBe('sprint');
      for (const page of ['backlog', 'sprint'] as const) expect(phoneParent(PAGE_HREF[page], spaces), `${p.who}: ${page}`).toMatchObject({ kind: 'space' });
    }
  });

  it('offers a Mixed project Backlog once chosen and Sprint once a phase runs in sprints, and a project not yet chosen neither', () => {
    const layla: Person = { who: 'Layla Haddad', role: 'manager' };
    expect(places('mixed', layla, false).inSpaces).toEqual(['plan: backlog']);
    expect(places('mixed', layla, true).inSpaces).toEqual(['plan: backlog', 'run: sprint']);
    // Until the approach is chosen the project reads as Step by step (approachOf), so nothing of either shows.
    expect(places('step_by_step', layla, true).inSpaces).toEqual([]);
  });
});

describe('the Organisation area on a phone', () => {
  it('goes back from its pages to its list of pages, and from the list to Today', () => {
    const manager = spacesFor('manager', reads);
    expect(phoneParent('/organisation', manager)).toEqual({ kind: 'space', space: 'today', href: LANDING });
    expect(phoneParent('/organisation/members', manager)).toEqual({ kind: 'organisation', href: '/organisation' });
    expect(phoneParent('/organisation/templates', manager)).toEqual({ kind: 'organisation', href: '/organisation' });
    // A project in the portfolio goes back to the portfolio, named as its page.
    expect(phoneParent('/organisation/projects/p1', manager)).toEqual({ kind: 'organisation', href: '/organisation/projects', page: 'projects' });
    expect(phoneParent('/knowledge', manager)).toEqual({ kind: 'space', space: 'today', href: '/today' });
    expect(phoneParent('/knowledge/lessons/l1', manager)).toEqual({ kind: 'knowledge', href: '/knowledge' });
    expect(phoneParent('/knowledge/library/new', manager)).toEqual({ kind: 'knowledge', href: '/knowledge' });
  });
});

describe('where somebody opens the app', () => {
  it('is a Today or the organisation’s projects, and no page behind them', () => {
    for (const path of [LANDING, ALL_TODAY, PAGE_HREF.sponsorHome, PORTFOLIO]) expect(isFirstPage(path), path).toBe(true);
    for (const path of [`${PORTFOLIO}/x`, '/organisation', '/settings', PAGE_HREF.schedule]) expect(isFirstPage(path), path).toBe(false);
  });
});

describe('a leader who holds no role on the project open', () => {
  it('reads the organisation’s name round the pages that are of no project, and the project’s on its own', () => {
    for (const path of ['/knowledge', '/knowledge/library/x', '/settings', '/organisation']) expect(namesOrganisation(path, true), path).toBe(true);
    for (const path of ['/', '/plan/team', '/settings/project', '/knowledgeable']) expect(namesOrganisation(path, true), path).toBe(false);
  });
  it('is nobody who is on it: their project stays named', () => {
    for (const path of ['/knowledge', '/settings', '/']) expect(namesOrganisation(path, false), path).toBe(false);
    expect(namesOrganisation('/organisation', false)).toBe(true);
  });
});

describe('someone with no project yet', () => {
  it('is kept from the pages that only a project fills, and from nothing else', () => {
    for (const path of ['/plan', '/plan/team', '/plan/rehearsal', '/plan/documents/d1', '/run/tasks', '/report/stages/closure', '/today/review', '/sponsor']) expect(needsProject(path), path).toBe(true);
    for (const path of ['/today', '/today/all', '/organisation', '/organisation/projects', '/knowledge', '/knowledge/library/new', '/settings', '/settings/project', '/projects/new']) expect(needsProject(path), path).toBe(false);
  });
});

describe('someone whose projects couldn’t be read', () => {
  it('reads what is the same without them, and is told on every other page', () => {
    for (const path of ['/organisation', '/organisation/projects', '/organisation/projects/p1', '/knowledge', '/knowledge/library/new', '/settings', '/projects/new']) expect(outsideProjects(path), path).toBe(true);
    for (const path of ['/', '/today', '/today/all', '/plan', '/run/tasks', '/report/stages', '/sponsor', '/settings/project', '/my-tasks', '/documents/d1']) expect(outsideProjects(path), path).toBe(false);
  });

  it('are left by whoever has another role by now, where that one has no such page', () => {
    for (const path of ['/plan/budget', '/plan/contract', '/plan/rehearsal/r1', '/report/health']) expect(mayOpen(path, 'team'), path).toBe(false);
    for (const path of ['/plan', '/plan/schedule', '/run/tasks', '/report/reports/r1', '/today', '/today/all', '/organisation', '/knowledge/library/k1']) expect(mayOpen(path, 'team'), path).toBe(true);
    // Their Today is another page, and an observer has no Run at all.
    expect(mayOpen('/today', 'sponsor')).toBe(false);
    expect(mayOpen('/run', 'observer')).toBe(false);
    expect(mayOpen('/plan/schedule', null)).toBe(false);
  });
});
