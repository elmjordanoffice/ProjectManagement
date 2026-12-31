/**
 * Reports and the status for the demo project, written by the test harness (not by Deputy, and not
 * part of the demo seed, which records them in the journeys): a status snapshot recorded through
 * app.record_status and Layla Haddad's note beside it; a monthly report for the sponsor holding the
 * budget, sent to Omar Saleh; a client progress report sent to Qamar Health Cluster, with a live
 * link; a weekly status shared with the team and observers; a draft weekly status; comments on the
 * status, the reports, two risks and a question to Omar; an organisation template; a saved custom
 * report. Run as the table owner acting as each person, so each step goes through the functions the
 * app uses. Call after insertRegisterFixture.
 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { DEMO } from '../seed/demo';
import { planId } from '../seed/plan';
import { sponsorId } from '../seed/sponsor';
import { FIXTURE } from './registers-fixture';

const U = DEMO.users;

function reportId(key: string): string {
  const h = createHash('sha256').update(`almodeer-reports-fixture:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `01a2309f-${h.slice(0, 4)}-7${h.slice(5, 8)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const REPORTS = {
  monthly: reportId('monthly'),
  client: reportId('client'),
  weekly: reportId('weekly'),
  draft: reportId('draft'),
  template: reportId('template'),
  saved: reportId('saved'),
  comments: {
    omarOnStatus: reportId('comment:omar-status'),
    laylaOnStatus: reportId('comment:layla-status'),
    laylaOnClient: reportId('comment:layla-client'),
    omarOnMonthly: reportId('comment:omar-monthly'),
    yousefOnHosting: reportId('comment:yousef-hosting'),
    laylaOnAnnex: reportId('comment:layla-annex'),
    omarOnQuestion: reportId('comment:omar-question'),
    laylaOnWeekly: reportId('comment:layla-weekly'),
  },
  /** The live link's token, which the project manager is shown once: 32 random bytes as base64url. */
  token: createHash('sha256').update('almodeer-reports-fixture:token').digest('base64url'),
  /** The PDF somebody downloaded of the client's report, and its fingerprint. */
  fileHash: createHash('sha256').update('almodeer-reports-fixture:file').digest('hex'),
  /** The two questions the seed addresses to Omar. */
  secondDeveloper: sponsorId('decision:second-developer'),
  interfaceSpecification: sponsorId('decision:interface-specification'),
} as const;

/** Rows the fixture finds when it is written. */
export const WRITTEN = { snapshot: '', link: '' };

export const NOTE = 'Qamar has the solution design for review. We expect their acceptance next week.';

/** The snapshot the rule computes on the seed on 10 March 2027 (docs/reports-and-sponsor.md section 9.8), as the server would record it. */
export const SNAPSHOT = {
  status: 'at_risk',
  since: '2027-03-08',
  likely: '2027-12-08',
  earliest: '2027-09-26',
  latest: '2027-12-08',
  reasons: [
    { key: 'contract_date_missed', count: 1, counting: true, from: '2027-03-08', ids: [planId('m2')] },
    { key: 'likely_after_contract', count: 1, counting: false, from: '2027-03-10' },
    { key: 'cost_forecast_over', count: 1, counting: false, from: '2027-03-10' },
  ],
};

export const TODAY = '2027-03-10';

type Figure = { key: string; label: string; unit: string; measure: string; computed: unknown };

/** A report's content as code composes it: its blocks, each figure as shown, the entries it holds and those included on purpose. */
export function reportContent(blocks: string[], figures: Figure[], entries: string[] = [], included: string[] = []): Record<string, unknown> {
  return {
    kind: 'report',
    blocks: blocks.map((key) => ({ key })),
    figures: Object.fromEntries(figures.map((f) => [f.key, { value: f.computed, edited: false, label: f.label }])),
    entries,
    includedOnPurpose: included,
  };
}

/** Runs one statement, as a test's query or a client's does. */
export type Run = (text: string, params?: readonly unknown[]) => Promise<unknown>;

/** Writes a draft report with its row and figures, as the person the connection acts for. */
export async function draftReport(
  run: Run,
  r: {
    id: string;
    kind: string;
    audience: string;
    title: string;
    toParty?: string | null;
    language?: string;
    blocks: string[];
    figures?: Figure[];
    entries?: string[];
    included?: string[];
    by: string;
    template?: string | null;
  },
): Promise<void> {
  const figures = r.figures ?? [];
  await run(
    `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, period_from, period_to, content, created_by)
     values ($1, $2, $3, 'report', $4, $5, $6, '2027-03-01', $7, $8, $9)`,
    [r.id, DEMO.org, DEMO.project, r.title, r.language ?? 'en', r.toParty ?? null, TODAY, reportContent(r.blocks, figures, r.entries, r.included), r.by],
  );
  await run('insert into report (outgoing_id, org_id, project_id, kind, audience, template_id) values ($1, $2, $3, $4, $5, $6)', [
    r.id, DEMO.org, DEMO.project, r.kind, r.audience, r.template ?? null,
  ]);
  for (const f of figures) {
    await run(
      'insert into report_figure (id, org_id, project_id, report_id, key, label, unit, source, computed) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, $8)',
      [DEMO.org, DEMO.project, r.id, f.key, f.label, f.unit, { measure: f.measure }, JSON.stringify(f.computed)],
    );
  }
}

export const BUDGET_FIGURES: Figure[] = [
  { key: 'budget.total', label: 'Budget', unit: 'minor', measure: 'budget_summary', computed: '360000000' },
  { key: 'budget.spent', label: 'Spent', unit: 'minor', measure: 'budget_summary', computed: '40650000' },
];
export const MILESTONE_FIGURES: Figure[] = [{ key: 'milestones.late', label: 'Milestones late', unit: 'count', measure: 'milestones_missed', computed: 1 }];
/** The status block's own figures: the status, its day and the likely finish, which only the rule sets. */
export const STATUS_FIGURES: Figure[] = [
  { key: 'status.word', label: 'Status', unit: 'status', measure: 'status', computed: 'at_risk' },
  { key: 'status.since', label: 'Status since', unit: 'date', measure: 'status', computed: '2027-03-08' },
  { key: 'forecast.likely', label: 'Likely finish', unit: 'date', measure: 'forecast', computed: '2027-12-08' },
];

/** Approves and marks sent, as Layla, with the roles ticked and who it went to. */
async function approveAndSend(c: pg.Client, id: string, roles: string[], recipients: { name: string; party: string }[]): Promise<void> {
  await c.query('select app.approve_outgoing($1, 1)', [id]);
  await c.query("select app.mark_outgoing_sent($1, 2, $2, $3::project_role[], null, null, $4)", [id, TODAY, roles, JSON.stringify(recipients)]);
}

const asClient = (c: pg.Client): Run => (text, params) => c.query(text, params as unknown[]);
const actAs = (c: pg.Client, user: string) => c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, DEMO.org]);

export async function insertReportFixture(c: pg.Client): Promise<void> {
  await c.query('begin');
  try {
    // The status, recorded as the rule would on the first read, and Layla's note.
    await actAs(c, U.layla.id);
    const [{ fingerprint }] = (await c.query('select fingerprint from app.status_evidence($1, $2)', [DEMO.project, TODAY])).rows;
    await c.query('select * from app.record_status($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)', [
      DEMO.project, TODAY, fingerprint, SNAPSHOT.status, SNAPSHOT.since, SNAPSHOT.likely, SNAPSHOT.earliest, SNAPSHOT.latest, JSON.stringify(SNAPSHOT.reasons),
    ]);
    const [{ snapshot_id: snapshot }] = (await c.query('select snapshot_id from app.project_status($1)', [DEMO.project])).rows;
    WRITTEN.snapshot = snapshot as string;
    await c.query('insert into status_note (id, org_id, project_id, snapshot_id, body, written_by) values (app.uuidv7(), $1, $2, $3, $4, $5)', [
      DEMO.org, DEMO.project, snapshot, NOTE, U.layla.id,
    ]);

    // An organisation template, uploaded by Maha Qasim, the admin.
    await actAs(c, U.maha.id);
    await c.query(
      `insert into report_template (id, org_id, name, file_key, sha256, file_type, fields, language, uploaded_by)
       values ($1, $2, 'Sarab report', 'templates/sarab-report.docx', repeat('1', 64), 'docx', $3, 'en', $4)`,
      [REPORTS.template, DEMO.org, ['org.logo', 'project.name', 'report.title', 'summary', 'risks.top', 'chart.forecast'], U.maha.id],
    );

    // The monthly report, for Omar, holding the budget and an internal risk: sent to the sponsor only.
    await actAs(c, U.layla.id);
    await draftReport(asClient(c), {
      id: REPORTS.monthly,
      kind: 'monthly',
      audience: 'sponsor',
      title: 'Monthly report, March 2027',
      blocks: ['heading', 'summary', 'status', 'milestones', 'budget', 'risks'],
      figures: [...BUDGET_FIGURES, ...MILESTONE_FIGURES],
      entries: [FIXTURE.risk('testing'), FIXTURE.risk('annex')],
      by: U.layla.id,
      template: REPORTS.template,
    });
    await approveAndSend(c, REPORTS.monthly, ['sponsor'], [{ name: 'Omar Saleh', party: 'Sarab Systems' }]);

    // The client progress report, to Qamar Health Cluster, with the risk marked safe to share outside.
    await draftReport(asClient(c), {
      id: REPORTS.client,
      kind: 'client_progress',
      audience: 'client',
      title: 'Progress report 1',
      toParty: DEMO.partyClient,
      blocks: ['heading', 'milestones', 'we_owe', 'you_owe', 'risks'],
      figures: MILESTONE_FIGURES,
      entries: [FIXTURE.risk('annex')],
      by: U.layla.id,
    });
    await approveAndSend(c, REPORTS.client, [], [
      { name: 'Salma Rahman', party: 'Qamar Health Cluster' },
      { name: 'Khalid Mansour', party: 'Qamar Health Cluster' },
    ]);
    WRITTEN.link = (await c.query('select link_id from app.make_report_link($1, $2, 7)', [REPORTS.client, REPORTS.token])).rows[0].link_id;
    await c.query("select app.keep_report_file($1, (select id from outgoing_approval where outgoing_id = $1), 'pdf', 'en', null, $2, $3)", [
      REPORTS.client, `${DEMO.org}/${REPORTS.fileHash}`, REPORTS.fileHash,
    ]);

    // A weekly status for the team, holding only what the team and observers read.
    await draftReport(asClient(c), {
      id: REPORTS.weekly,
      kind: 'weekly_status',
      audience: 'team',
      title: 'Weekly status, 10 March 2027',
      blocks: ['heading', 'summary', 'milestones', 'work', 'risks'],
      figures: MILESTONE_FIGURES,
      entries: [FIXTURE.risk('annex')],
      by: U.layla.id,
    });
    await approveAndSend(c, REPORTS.weekly, ['team', 'observer'], [{ name: 'Yousef Karim', party: 'Sarab Systems' }]);

    // A draft Hana Aziz, the co-manager, prepared.
    await actAs(c, U.hana.id);
    await draftReport(asClient(c), { id: REPORTS.draft, kind: 'weekly_status', audience: 'team', title: 'Weekly status, 17 March 2027', blocks: ['heading', 'milestones'], by: U.hana.id });

    // A saved custom report.
    await actAs(c, U.layla.id);
    await c.query(
      `insert into saved_report (id, org_id, project_id, owner_id, name, request, query, catalogue_version)
       values ($1, $2, $3, $4, 'Open risks by attention', 'Open risks by attention', $5, 1)`,
      [REPORTS.saved, DEMO.org, DEMO.project, U.layla.id, { measures: ['risks_open'], dimensions: ['attention'], filters: [], period: { kind: 'this_year' } }],
    );

    // Comments, each written as its author.
    const comment = async (id: string, author: string, type: string, subject: string, body: string, replyTo: string | null = null) => {
      await actAs(c, author);
      await c.query(
        'insert into comment (id, org_id, project_id, subject_type, subject_id, reply_to_id, author_id, body) values ($1, $2, $3, $4, $5, $6, $7, $8)',
        [id, DEMO.org, DEMO.project, type, subject, replyTo, author, body],
      );
    };
    await comment(REPORTS.comments.omarOnStatus, U.omar.id, 'status_snapshot', snapshot, 'Thank you. I will call Qamar’s sponsor this week.');
    await comment(REPORTS.comments.laylaOnStatus, U.layla.id, 'status_snapshot', snapshot, 'I will send you the review dates today.', REPORTS.comments.omarOnStatus);
    await comment(REPORTS.comments.laylaOnClient, U.layla.id, 'report', REPORTS.client, 'Salma asked for this one by Thursday.');
    await comment(REPORTS.comments.omarOnMonthly, U.omar.id, 'report', REPORTS.monthly, 'The budget line for design looks high.');
    await comment(REPORTS.comments.laylaOnWeekly, U.layla.id, 'report', REPORTS.weekly, 'Hana will send the next one.');
    await comment(REPORTS.comments.yousefOnHosting, U.yousef.id, 'register_entry', FIXTURE.risk('hosting'), 'The approval was asked for on 9 March.');
    await comment(REPORTS.comments.laylaOnAnnex, U.layla.id, 'register_entry', FIXTURE.risk('annex'), 'Still no Annex A from Qamar.');
    await comment(REPORTS.comments.omarOnQuestion, U.omar.id, 'decision', REPORTS.secondDeveloper, 'Which developer would join?');
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  }
}

/** Every table step 3c adds, with the three that keep what was given of a report (migration 0210). */
export const REPORT_TABLES = [
  'status_snapshot', 'status_note', 'last_seen', 'report_template', 'report', 'report_figure', 'report_link', 'report_file', 'report_reopened', 'report_given', 'saved_report', 'comment',
] as const;
