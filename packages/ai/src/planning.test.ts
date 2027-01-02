import { describe, expect, it } from 'vitest';
import { checkPlan, ClientEmail, composePlan, parsePlanContent, type ComposeWords, type MatrixSection, type TableSection, type TextSection, type ListSection } from '@almodeer/domain';
import { aiFromEnv } from './config';
import { FIXTURE_MODEL, FixtureProvider, type FixtureSet } from './fixture';
import { applyDraft, challengePlan, draftClientEmail, draftKickoffOutline, draftPlan, renderBrief, renderPlan, type DeputyBrief, type DraftOutput } from './planning';
import { AiError } from './provider';

const uuid = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;

const brief: DeputyBrief = {
  language: 'en',
  project: { name: 'Patient portal', code: 'QH-PP', client: 'Qamar Health', startsOn: '2027-01-10', finishesOn: '2027-09-30', currency: 'SAR' },
  facts: [
    { id: uuid(1), kind: 'scope', label: 'Clause 2.1', fields: { statement: 'Build the patient portal', boundary: 'included' } },
    { id: uuid(2), kind: 'deliverable', label: 'Clause 4.3', fields: { title: 'Solution design document', description: null, dueDate: null, dueRule: '45 days after the start date' } },
    { id: uuid(3), kind: 'deliverable', label: 'Clause 4.3', fields: { title: 'Release for testing', description: null, dueDate: '2027-06-15', dueRule: null } },
    { id: uuid(4), kind: 'acceptance_criterion', label: 'Clause 6.2', fields: { deliverable: null, criterion: 'Deemed accepted ten working days after delivery', measurable: true } },
    { id: uuid(5), kind: 'obligation', label: 'Clause 9.1', fields: { owedBy: 'supplier', kind: 'report', description: 'Send a progress report', dueRule: null, recurrence: 'every two weeks', noticeDays: null } },
  ],
  people: [
    { id: uuid(101), name: 'Layla Haddad', organisation: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Project manager', projectRole: 'manager' },
    { id: uuid(102), name: 'Omar Saleh', organisation: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Delivery director', projectRole: 'sponsor' },
    { id: uuid(103), name: 'Salma Rahman', organisation: 'Qamar Health', partyKind: 'client', roleTitle: 'Digital lead', projectRole: 'client_rep' },
  ],
  milestones: [],
  answers: [{ id: uuid(201), question: 'Who signs off deliverables for the client?', answer: 'Salma Rahman, the digital lead.' }],
  findings: [{ id: uuid(301), kind: 'gap', severity: 'high', status: 'open', title: 'No acceptance criteria for the design', explanation: 'The contract names the document but not how it is accepted.' }],
};

const words: ComposeWords = { percent: (v) => `${v}%`, amount: (v, c) => `${c ?? ''} ${v}`.trim(), daysToPay: (d) => `${d} days`, role: (r) => r };
let next = 0;
const newId = () => `e${++next}`;
const rendered = renderBrief(brief);

const provider = (fixtures: FixtureSet) => new FixtureProvider(fixtures);
const settings = { effort: 'high' as const };

describe('the planning brief', () => {
  it('numbers every fact, answer, issue, person and milestone, the same way every time', () => {
    expect(rendered.text).toContain('F2 deliverable (Clause 4.3): Solution design document');
    expect(rendered.text).toContain('A1 Question: Who signs off deliverables for the client? Answer: Salma Rahman, the digital lead.');
    expect(rendered.text).toContain('G1 gap, high, open: No acceptance criteria for the design.');
    expect(rendered.text).toContain('T3 Salma Rahman, Qamar Health (client): Digital lead, client representative');
    expect(rendered.text).toContain('(none: the plan has no milestones yet)');
    expect([...rendered.sources.keys()]).toEqual(['F1', 'F2', 'F3', 'F4', 'F5', 'A1', 'G1']);
    expect(rendered.sources.get('A1')!.ref).toEqual({ kind: 'answer', id: uuid(201), label: 'Who signs off deliverables for the client?' });
    expect(renderBrief(brief).text).toBe(rendered.text);
  });
});

describe('drafting a plan', () => {
  const charter: DraftOutput<'charter'> = {
    purpose: { text: 'Give Qamar Health’s patients one place to book and follow their care.', refs: ['F1'], why: '' },
    objectives: [
      { text: 'Deliver the release for testing by 2027-06-15.', refs: ['F3'], why: '' },
      { text: 'Cut call-centre bookings by 40%.', refs: ['F1', 'F99'], why: 'The client mentioned call volumes.' },
    ],
    scope: { text: 'The patient portal as described in clause 2.1.', refs: ['F1'], why: '' },
    success: [],
    assumptions: [{ text: 'The client signs off within ten working days.', refs: ['F4'], why: '' }],
    constraints: [],
    risks: [{ text: 'The design may stall without acceptance criteria.', refs: ['G1'], why: 'Nothing says how it is accepted.' }],
    authority: { text: '', refs: [], why: '' },
  };

  it('fills the judgement sections, keeps the composed ones, and drops references to nothing', () => {
    const composed = composePlan('charter', brief, words, newId);
    const { content, stats } = applyDraft('charter', composed, charter, rendered, newId);
    expect(() => parsePlanContent('charter', content)).not.toThrow();
    const purpose = content.sections.purpose as TextSection;
    expect(purpose).toMatchObject({ origin: 'deputy', refs: [{ kind: 'fact', id: uuid(1), label: 'Clause 2.1' }], why: null, check: null });
    expect(content.sections.deliverables).toEqual(composed.sections.deliverables);
    const objectives = (content.sections.objectives as ListSection).items;
    expect(objectives[0]).toMatchObject({ check: null, refs: [{ id: uuid(3) }] });
    // 40% is in none of its sources, and F99 names nothing.
    expect(objectives[1]).toMatchObject({ check: 'number_not_in_sources', refs: [{ id: uuid(1) }], why: 'The client mentioned call volumes.' });
    expect(stats).toMatchObject({ droppedRefs: 1, checked: 1 });
    // "ten" in words is not a number written with digits; the clause number is in the cited label.
    expect((content.sections.assumptions as ListSection).items[0]!.check).toBeNull();
    expect((content.sections.scope as TextSection).check).toBeNull();
    expect(checkPlan('charter', content).map((c) => c.section)).toEqual(expect.arrayContaining(['success', 'constraints', 'authority']));
  });

  it('leaves out a risk that rests on an issue the manager settled, and keeps what else cites it', () => {
    const settled = renderBrief({ ...brief, findings: [{ ...brief.findings[0]!, status: 'resolved' }, { ...brief.findings[0]!, id: uuid(302), title: 'Annex A is missing' }] });
    const risk = (text: string, refs: string[]) => ({ text, refs, why: '' });
    const output = { ...charter, risks: [risk('The design may stall.', ['A1', 'G1']), risk('Annex A is missing.', ['G2'])], assumptions: [risk('The design is accepted as agreed.', ['G1'])] };
    const { content, stats } = applyDraft('charter', composePlan('charter', brief, words, newId), output, settled, newId);
    const texts = (key: string) => (content.sections[key] as ListSection).items.map((i) => i.text);
    expect(texts('risks')).toEqual(['Annex A is missing.']);
    expect(texts('assumptions')).toEqual(['The design is accepted as agreed.']);
    expect(stats.entries).toBe(6);
  });

  it('fills the stakeholder register by person, and ignores people who are not in the brief', () => {
    const composed = composePlan('stakeholders', brief, words, newId);
    const { content, stats } = applyDraft(
      'stakeholders',
      composed,
      {
        people: [
          { person: 'T3', needs: 'A portal patients actually use', influence: 'high', engagement: 'A fortnightly demo', refs: ['A1'], why: 'She signs off.' },
          { person: 'T9', needs: 'Nothing', influence: 'low', engagement: 'None', refs: [], why: '' },
        ],
      },
      rendered,
      newId,
    );
    const rows = (content.sections.register as TableSection).rows;
    expect(rows.find((r) => r.id === uuid(103))).toMatchObject({ origin: 'deputy', cells: { name: 'Salma Rahman', influence: 'high', engagement: 'A fortnightly demo' } });
    expect(rows.find((r) => r.id === uuid(101))).toMatchObject({ origin: 'team', cells: { engagement: '' } });
    expect(rows).toHaveLength(3);
    expect(stats.entries).toBe(1);
  });

  it('puts the matrix letters on the deliverable rows and adds the activities the contract assigns', () => {
    const composed = composePlan('responsibilities', brief, words, newId);
    const { content, stats } = applyDraft(
      'responsibilities',
      composed,
      {
        rows: [
          { deliverable: 'F3', activity: '', cells: [{ person: 'T1', letter: 'A' }, { person: 'T3', letter: 'C' }, { person: 'T7', letter: 'R' }], refs: [], why: '' },
          { deliverable: '', activity: 'Fortnightly progress report', cells: [{ person: 'T1', letter: 'A' }], refs: ['F5'], why: 'Clause 9.1 requires it.' },
        ],
      },
      rendered,
      newId,
    );
    const matrix = content.sections.matrix as MatrixSection;
    expect(() => parsePlanContent('responsibilities', content)).not.toThrow();
    expect(matrix.rows.map((r) => r.activity)).toEqual(['Solution design document', 'Release for testing', 'Fortnightly progress report']);
    expect(matrix.rows[1]!.cells).toEqual({ [uuid(101)]: 'A', [uuid(103)]: 'C' });
    expect(matrix.rows[0]!.cells).toEqual({});
    expect(matrix.rows[2]).toMatchObject({ origin: 'deputy', refs: [{ id: uuid(5) }] });
    expect(stats.droppedPeople).toBe(1);
    expect(checkPlan('responsibilities', content).map((c) => [c.code, c.subject])).toEqual([['row_without_accountable', 'Solution design document']]);
  });

  it('checks Deputy’s reason against the sources as well as its text', () => {
    const composed = composePlan('risks', brief, words, newId);
    const { content, stats } = applyDraft(
      'risks',
      composed,
      {
        risks: [
          // F4 gives ten working days in words; the reason says 5.
          { risk: 'Reviews run late', likelihood: 'high', impact: 'high', owner: 'T1', response: 'Book the reviews now', trigger: 'No comments in a week', refs: ['F4'], why: 'The client has only 5 working days to review (F4).' },
          { risk: 'Testing slips', likelihood: 'medium', impact: 'high', owner: 'T1', response: 'Hold time back', trigger: 'Late builds', refs: ['F3'], why: 'Testing starts on 2027-06-15.' },
          // "F4" names the clause it relies on; it is not the number 4.
          { risk: 'Access isn’t confirmed at www.example.com', likelihood: 'low', impact: 'low', owner: 'T1', response: 'Confirm it', trigger: 'No answer', refs: ['F4'], why: 'F4 needs it.' },
          { risk: 'Deemed acceptance (F4) catches the team out', likelihood: 'medium', impact: 'medium', owner: 'T1', response: 'Diarise each review', trigger: 'A review goes quiet', refs: ['F4'], why: 'F4 deems a deliverable accepted after ten working days.' },
        ],
      },
      rendered,
      newId,
    );
    const rows = (content.sections.register as TableSection).rows;
    expect(rows.map((r) => [r.why, r.check])).toEqual([
      ['The client has only 5 working days to review (F4).', 'number_not_in_sources'],
      ['Testing starts on 2027-06-15.', null],
      ['F4 needs it.', 'number_not_in_sources'],
      ['F4 deems a deliverable accepted after ten working days.', null],
    ]);
    expect(stats.checked).toBe(2);

    const matrix = applyDraft(
      'responsibilities',
      composePlan('responsibilities', brief, words, newId),
      { rows: [{ deliverable: 'F3', activity: '', cells: [{ person: 'T1', letter: 'A' }], refs: ['F3'], why: 'Due on 2027-07-01, so Layla answers for it.' }] },
      rendered,
      newId,
    ).content.sections.matrix as MatrixSection;
    expect(matrix.rows.find((r) => r.activity === 'Release for testing')).toMatchObject({ origin: 'deputy', check: 'number_not_in_sources' });
  });

  it('checks the reason for a deliverable’s row against that deliverable’s fact, even when Deputy cites nothing else', () => {
    const matrix = applyDraft(
      'responsibilities',
      composePlan('responsibilities', brief, words, newId),
      { rows: [{ deliverable: 'F3', activity: '', cells: [{ person: 'T1', letter: 'A' }], refs: [], why: 'Due on 2027-06-15, so Layla answers for it.' }] },
      rendered,
      newId,
    ).content.sections.matrix as MatrixSection;
    // The row is F3's, and F3 gives 2027-06-15.
    expect(matrix.rows.find((r) => r.activity === 'Release for testing')).toMatchObject({ origin: 'deputy', why: 'Due on 2027-06-15, so Layla answers for it.', check: null, refs: [{ id: uuid(3) }] });
  });

  it('names risk owners from the team, and leaves the owner blank when the number names no one', () => {
    const composed = composePlan('risks', brief, words, newId);
    const { content } = applyDraft(
      'risks',
      composed,
      {
        risks: [
          { risk: 'Design sign-off stalls', likelihood: 'high', impact: 'high', owner: 'T1', response: 'Agree criteria now', trigger: 'No comments after a week', refs: ['G1'], why: '' },
          { risk: 'Testing slips', likelihood: 'medium', impact: 'high', owner: 'T42', response: 'Hold time back', trigger: 'Late builds', refs: ['F3'], why: '' },
        ],
      },
      rendered,
      newId,
    );
    const rows = (content.sections.register as TableSection).rows;
    expect(rows.map((r) => r.cells.owner)).toEqual(['Layla Haddad', '']);
    expect(checkPlan('risks', content).map((c) => c.code)).toEqual(['risk_without_owner']);
  });

  it('asks the model for one plan and returns the merged content with its usage', async () => {
    const seen: string[] = [];
    const result = await draftPlan(
      provider({
        draft_plan: (request) => {
          seen.push(request.promptVersion, request.documents === rendered.text ? 'brief' : 'other');
          return { approach: { text: 'Design first, then build in two releases.', refs: [], why: 'Two deliverables in sequence.' }, buffer: { text: '', refs: [], why: '' }, dependencies: [] };
        },
      }),
      rendered,
      'schedule',
      composePlan('schedule', brief, words, newId),
      settings,
      newId,
    );
    expect(seen).toEqual(['plan-draft-2026-12-06/schedule', 'brief']);
    expect(result.model).toBe(FIXTURE_MODEL);
    expect((result.output.content.sections.approach as TextSection).origin).toBe('deputy');
    // One entry kept; the empty buffer is not an entry.
    expect(result).toMatchObject({ kept: 1, dropped: 0 });
    expect(result.output.stats.entries).toBe(1);
  });
});

describe('the second opinion', () => {
  it('keeps at most six points, drops empty ones and resolves what they cite', async () => {
    const composed = composePlan('scope', brief, words, newId);
    const point = (n: number) => ({ section: 'acceptance', weakness: `Weak ${n}`, why: 'It matters', usually: '', fix: 'Fix it', words: '', refs: ['G1', 'X3'] });
    let instruction = '';
    const result = await challengePlan(
      provider({
        challenge_plan: (request) => {
          instruction = request.instruction;
          return { points: [{ ...point(0), fix: ' ' }, { ...point(1), words: 'The client answers within __ days. ' }, ...[2, 3, 4, 5, 6, 7].map(point)] };
        },
      }),
      rendered,
      'scope',
      composed,
      checkPlan('scope', composed),
      settings,
    );
    expect(result.output.map((p) => p.weakness)).toEqual(['Weak 1', 'Weak 2', 'Weak 3', 'Weak 4', 'Weak 5', 'Weak 6']);
    // The empty point and the seventh are dropped, for the log of what Deputy did.
    expect(result).toMatchObject({ kept: 6, dropped: 2 });
    // The line that would settle it is ready to add, its blank always the same; most points have none.
    expect(result.output.map((p) => p.words)).toEqual(['The client answers within ____ days.', null, null, null, null, null]);
    expect(instruction).toContain('write that line, ready to add');
    expect(result.output[0]).toMatchObject({ usually: null, refs: [{ kind: 'finding', id: uuid(301) }] });
    expect(instruction).toContain('Section "included":\n- Build the patient portal [F1]');
    expect(instruction).toContain('- deliverables: deliverable without acceptance (Solution design document)');
  });

  it('lists the numbers and dates in a point that neither its sources nor the plan contain', async () => {
    const composed = composePlan('scope', brief, words, newId);
    const result = await challengePlan(
      provider({
        challenge_plan: () => ({
          points: [
            {
              section: 'acceptance',
              weakness: 'Review periods are not set out.',
              why: 'The contract requires the monthly report by the 3rd and gives only 5 days to review.',
              usually: '',
              fix: 'Plan the release for testing on 2027-06-15 and the review after it.',
              words: '',
              refs: ['F4'],
            },
            { section: 'deliverables', weakness: 'The release for testing is due 2027-06-15 with no review time.', why: 'Acceptance runs into go-live.', usually: '', fix: 'Hold back time.', words: '', refs: [] },
            {
              section: 'acceptance',
              weakness: 'Deemed acceptance (F4) is not in the plan.',
              why: 'F4 deems a deliverable accepted after ten working days, and the release for testing [F3] is due 2027-06-15.',
              usually: '',
              fix: 'Say who reviews each deliverable within the ten days of F4.',
              words: '',
              refs: ['F4', 'F3'],
            },
          ],
        }),
      }),
      rendered,
      'scope',
      composed,
      [],
      settings,
    );
    // 2027-06-15 is in the plan Deputy reviewed; 3 and 5 are in neither the cited fact nor the plan.
    // F4 and F3 name the facts the point relies on, so they are not figures to check.
    expect(result.output.map((p) => p.unverified)).toEqual([['3', '5'], [], []]);
  });

  it('counts the plan’s dates only as whole dates, so their days and months vouch for no number on its own', async () => {
    const composed = composePlan('scope', brief, words, newId);
    const plan = renderPlan('scope', composed, rendered);
    expect(plan).toContain('2027-06-15');
    expect(plan).toContain('45 days after the start date');
    const result = await challengePlan(
      provider({
        challenge_plan: () => ({
          points: [
            {
              section: 'deliverables',
              weakness: 'The review of the release for testing is not planned.',
              why: 'Its test report is due on the 15th, and the client reviews it in 6 days.',
              usually: '',
              fix: 'Keep the release on 2027-06-15 and the design 45 days after the start date, and plan the review between them.',
              words: '',
              refs: [],
            },
            { section: 'deliverables', weakness: 'The design review has no date.', why: 'Acceptance waits on it.', usually: '', fix: 'Agree the review for 1448-12-20هـ.', words: '', refs: [] },
          ],
        }),
      }),
      rendered,
      'scope',
      composed,
      [],
      settings,
    );
    // 15 and 6 are only the day and month of 2027-06-15, which the plan holds and the point writes too.
    // That date, and the 45 the plan gives outside any date, are in the plan. A Hijri date is not
    // read as a date, so its figures are checked as numbers.
    expect(result.output.map((p) => p.unverified)).toEqual([['15', '6'], ['1448', '12', '20']]);
  });

  it('refuses a point about a section the plan does not have', async () => {
    const composed = composePlan('scope', brief, words, newId);
    await expect(
      challengePlan(
        provider({ challenge_plan: () => ({ points: [{ section: 'budget', weakness: 'W', why: 'Y', usually: '', fix: 'F', words: '', refs: [] }] }) }),
        rendered,
        'scope',
        composed,
        [],
        settings,
      ),
    ).rejects.toThrow(AiError);
  });

  it('shows the plan to Deputy with every reference as its number in the brief', () => {
    const composed = composePlan('charter', brief, words, newId);
    expect(renderPlan('charter', composed, rendered)).toContain('- deliverable: Release for testing; due: 2027-06-15 [F3]');
  });
});

describe('kickoff drafts', () => {
  const charter = applyDraft(
    'charter',
    composePlan('charter', brief, words, newId),
    {
      purpose: { text: 'One place for patients to manage their care.', refs: ['F1'], why: '' },
      objectives: [],
      scope: { text: '', refs: [], why: '' },
      success: [],
      assumptions: [],
      constraints: [],
      risks: [],
      authority: { text: '', refs: [], why: '' },
    },
    rendered,
    newId,
  ).content;

  it('drafts the email, and lists numbers, dates and addresses the brief does not hold for the manager to check', async () => {
    const result = await draftClientEmail(
      provider({
        draft_client_email: () => ({
          subject: 'Patient portal: kickoff',
          body: 'Dear Salma,\n\nThe release for testing is due on 2027-06-15 (F3). Could we meet on 2027-01-05 with 17 people? There are 3 points to settle (G1). Please confirm at https://example.com/a-long-way-from-what-the-brief-holds.\n\nLayla Haddad',
          refs: ['F3', 'G9'],
        }),
      }),
      rendered,
      charter,
      settings,
    );
    expect(result.output).toMatchObject({ language: 'en', subject: 'Patient portal: kickoff', refs: [{ id: uuid(3) }] });
    // The brief numbers its facts F1 to F5, but those are references, not figures: 3 is in none of its text.
    expect(result.output.unverified).toEqual(['https://example.com/a-long-way-from-what', '2027-01-05', '17', '3']);
    expect(ClientEmail.safeParse(result.output).success).toBe(true);
    expect(result).toMatchObject({ kept: 1, dropped: 0 });
  });

  it('drafts both in the client’s language where that isn’t the charter’s', async () => {
    const asked: string[] = [];
    const answers = provider({
      draft_client_email: (r) => (asked.push(r.instruction), { subject: 'بوابة المرضى', body: 'السلام عليكم', refs: [] }),
      draft_kickoff_outline: (r) => (asked.push(r.instruction), { slides: [{ title: 'لماذا نجتمع', points: [], refs: [] }] }),
    });
    expect((await draftClientEmail(answers, rendered, charter, settings, 'ar')).output.language).toBe('ar');
    expect((await draftKickoffOutline(answers, rendered, charter, settings, newId, 'ar')).output.language).toBe('ar');
    expect(asked).toEqual([expect.stringMatching(/ in Arabic\. Sign it/), expect.stringMatching(/Write in Arabic\.$/)]);
  });

  it('drafts the outline slide by slide', async () => {
    const result = await draftKickoffOutline(
      provider({
        draft_kickoff_outline: () => ({
          slides: [
            { title: 'Why we are here', points: ['One place for patients', ''], refs: ['F1'] },
            { title: ' ', points: ['dropped'], refs: [] },
          ],
        }),
      }),
      rendered,
      charter,
      settings,
      newId,
    );
    expect(result.output.slides).toHaveLength(1);
    expect(result).toMatchObject({ kept: 1, dropped: 1 });
    expect(result.output.slides[0]).toMatchObject({ title: 'Why we are here', points: ['One place for patients'], refs: [{ id: uuid(1) }] });
    expect(result.output.unverified).toEqual([]);
  });
});

describe('the fixture provider', () => {
  it('answers only the tasks it has fixtures for, and only with output that fits the schema', async () => {
    const p = provider({ draft_client_email: () => ({ subject: 'S' }) });
    await expect(draftClientEmail(p, rendered, parsePlanContent('charter', composePlan('charter', brief, words, newId)), settings)).rejects.toMatchObject({ code: 'invalid_output' });
    await expect(
      challengePlan(p, rendered, 'scope', composePlan('scope', brief, words, newId), [], settings),
    ).rejects.toMatchObject({ code: 'recording_missing' });
  });

  it('says at once that nothing was written for a request its answer doesn’t know, which trying again won’t change', async () => {
    const unknown = provider({
      challenge_plan: () => {
        throw new Error('No passage contains "30 November 2026"');
      },
    });
    await expect(challengePlan(unknown, rendered, 'scope', composePlan('scope', brief, words, newId), [], settings)).rejects.toMatchObject({ code: 'recording_missing', detail: 'challenge_plan', retryable: false });
  });

  it('is chosen by AI_PROVIDER=fixture with fixtures in development and tests, and refused anywhere else', () => {
    const fixtures: FixtureSet = {};
    expect(aiFromEnv({ AI_PROVIDER: 'fixture', NODE_ENV: 'test' }, fixtures)).toMatchObject({ available: true, provider: { name: 'fixture', model: FIXTURE_MODEL } });
    expect(aiFromEnv({ AI_PROVIDER: 'fixture', NODE_ENV: 'development' }, fixtures)).toMatchObject({ available: true, provider: { name: 'fixture' } });
    expect(aiFromEnv({ AI_PROVIDER: 'fixture', NODE_ENV: 'test' })).toMatchObject({ available: false, reason: 'no_fixtures' });
    expect(aiFromEnv({ AI_PROVIDER: 'fixture', NODE_ENV: 'production' }, fixtures)).toMatchObject({ available: false, reason: 'bad_setting' });
    // A server started without NODE_ENV is treated as production.
    expect(aiFromEnv({ AI_PROVIDER: 'fixture' }, fixtures)).toMatchObject({ available: false, reason: 'bad_setting' });
  });
});
