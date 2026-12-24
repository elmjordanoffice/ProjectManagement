/**
 * TEST FIXTURES standing in for Deputy's plan-set tasks. Every answer here was written by hand for
 * these tests; none is model output, and none is shown as Deputy's work. Answers find fact and
 * person numbers by phrases in the rendered brief, so they stay valid whatever ids the database gave.
 */
import type { AiRequest } from '@almodeer/ai';
import type { PlanKind } from '@almodeer/domain';
import type { FixtureAnswers } from './fixture-provider';

/** The brief's number ("F2", "T5") of the first line of that kind containing the phrase. */
export function numberOf(brief: string, prefix: 'F' | 'A' | 'G' | 'T', phrase: string): string {
  const line = brief.split('\n').find((l) => new RegExp(`^${prefix}\\d+ `).test(l) && l.includes(phrase));
  if (!line) throw new Error(`No ${prefix} line contains "${phrase}"`);
  return line.split(' ')[0]!;
}

const kindOf = (request: AiRequest<unknown>) => request.promptVersion.split('/')[1] as PlanKind;
const none = { refs: [] as string[], why: '' };

/** The words of the charter's purpose, so tests can look for them where they must not be (logs, audit). */
export const PURPOSE = 'Give Qamar Health a patient portal its staff accept for user testing.';

function draft(d: string, kind: PlanKind) {
  const release = numberOf(d, 'F', 'deliverable');
  const report = numberOf(d, 'F', 'progress report');
  const layla = numberOf(d, 'T', 'Layla Haddad');
  const yousef = numberOf(d, 'T', 'Yousef Karim');
  const salma = numberOf(d, 'T', 'Salma Rahman');
  switch (kind) {
    case 'charter':
      return {
        purpose: { text: PURPOSE, refs: [release], why: '' },
        objectives: [{ text: 'Hand over the release for user acceptance testing by its contract date.', refs: [release], why: 'The contract fixes this date.' }],
        scope: { text: 'The portal and its release for testing, as the contract describes them.', refs: [release], why: '' },
        success: [{ text: 'The client accepts the testing release without a second round.', refs: [release], why: '' }],
        // 17 is in no source: the entry is marked for the manager to check.
        assumptions: [{ text: 'Testing needs 17 people from the client.', refs: [release], why: 'Staffing for testing is not in the contract.' }],
        constraints: [],
        risks: [{ text: 'The two dates for the testing release are not settled.', refs: [numberOf(d, 'G', 'Two dates')], why: '' }],
        authority: { text: 'The project manager decides day-to-day matters; changes to dates go to the sponsor.', ...none },
      };
    case 'scope':
      return {
        summary: { text: 'The patient portal, built and released for user testing.', refs: [release], why: '' },
        acceptance: { text: 'The client reviews each deliverable and says whether it is accepted.', ...none },
        assumptions: [],
        constraints: [],
        changes: { text: 'A change is asked for in writing, priced, and approved by both sides before work starts.', ...none },
      };
    case 'schedule':
      return {
        approach: { text: 'Build in stages towards the testing release.', refs: [release], why: '' },
        buffer: { text: 'A week is held back before the testing release.', ...none },
        dependencies: [{ text: 'Access to the client’s test environment.', ...none }],
      };
    case 'stakeholders':
      return { people: [{ person: salma, needs: 'A portal their staff can use from day one.', influence: 'high', engagement: 'A short meeting every two weeks.', refs: [], why: '' }] };
    case 'responsibilities':
      return {
        rows: [
          {
            deliverable: release,
            activity: '',
            cells: [
              { person: layla, letter: 'A' },
              { person: yousef, letter: 'R' },
            ],
            refs: [release],
            why: '',
          },
        ],
      };
    case 'risks':
      return {
        risks: [
          {
            risk: 'The testing release date is disputed.',
            likelihood: 'high',
            impact: 'high',
            owner: layla,
            response: 'Settle the date with the client in writing.',
            trigger: 'The client plans testing for the later date.',
            refs: [numberOf(d, 'G', 'Two dates')],
            why: '',
          },
        ],
      };
    case 'communication':
      return {
        messages: [{ what: 'Progress report', audience: 'Qamar Health', purpose: 'Keep the client informed.', frequency: 'Every two weeks', channel: 'Email', owner: layla, refs: [report], why: '' }],
      };
  }
}

const FIRST_SECTION: Record<PlanKind, string> = {
  charter: 'purpose',
  scope: 'summary',
  schedule: 'approach',
  stakeholders: 'register',
  responsibilities: 'matrix',
  risks: 'register',
  communication: 'plan',
};

export const PLAN_ANSWERS: FixtureAnswers = {
  draft_plan: (d, request) => draft(d, kindOf(request)),
  challenge_plan: (d, request) => ({
    points: [
      {
        section: FIRST_SECTION[kindOf(request)],
        weakness: 'It does not say which of the two testing dates applies.',
        why: 'The client and the team may plan for different dates.',
        usually: 'Testing starts 23 working days late and the dispute surfaces at acceptance.',
        fix: 'Name the agreed date once the client confirms it.',
        words: 'The client confirms the testing date by ____.',
        refs: [numberOf(d, 'G', 'Two dates')],
      },
    ],
  }),
  draft_kickoff_outline: (d) => ({
    slides: [
      { title: 'Why we are here', points: ['The portal and its testing release'], refs: [numberOf(d, 'F', 'deliverable')] },
      { title: 'What we need from you', points: ['Agreement on the testing date', 'A team of 19 testers from the client'], refs: [] },
    ],
  }),
  draft_client_email: (d) => ({
    subject: 'Starting the Qamar patient portal',
    body: 'Dear Salma,\n\nI will manage the portal project for Sarab Systems. Could you confirm which testing date the client has agreed to?\n\nLayla Haddad',
    refs: [numberOf(d, 'G', 'Two dates')],
  }),
};
