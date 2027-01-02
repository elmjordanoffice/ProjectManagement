/**
 * WADI GHAIM REFILL APP'S CEREMONIES, WRITTEN BY US: fictional demo data (docs/delivery-and-agile.md
 * section 22.2), played after the project's history up to Sprint 4 on 10 March 2027 (wadi-ghaim.ts),
 * through the server's routes as each person would, with the project's day pinned to each day it plays:
 *
 * - the reviews of Sprints 1 to 3, recorded by Yousef Karim on each sprint's last day, with who took
 *   part, a line of feedback and what comes next; Reem Khatib's acceptance of each item those sprints
 *   finished is the history's, made in the app that day;
 * - their retrospectives, with notes by Yousef Karim and Lina Farouk in the three lists;
 * - the stand-up of Tuesday 9 March 2027: Lina answers on Lina's own Today, and Yousef records Tariq
 *   Habib's, Sami Odeh's and Dana Yassin's answers, as told, each item's confidence a check-in.
 *
 * Sprint 4's own review and retrospective, and the stand-up of 10 March, are the journeys' to record
 * (F10 and F11), so they are left for them. Nothing here changes an item, a sprint or a release, so the
 * figures of the charts and the status stay those the history gives.
 */
import type { clientOf } from './wadi-ghaim';

/** A route called by its path, as the person the caller signed in as. */
export type Call = <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => Promise<T>;

export type CeremonyPerson = 'yousef' | 'lina';

/** A route of a signed-in client called by its path, as the ceremonies call them. */
export function routeCaller(api: ReturnType<typeof clientOf>): Call {
  return <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
    const [space, name] = procedure.split('.') as [string, string];
    const node = (api as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
    return kind === 'query' ? node.query(input) : node.mutate(input);
  };
}

/** The sprints played: their numbers and last days, on the project's calendar. */
export const PLAYED_SPRINTS = [
  { number: 1, endsOn: '2027-01-28' },
  { number: 2, endsOn: '2027-02-11' },
  { number: 3, endsOn: '2027-02-25' },
] as const;

/** The words the fixture writes: a review's feedback and what comes next, and the retrospectives' notes. */
export const CEREMONY_WORDS = {
  feedback: {
    1: { line: 'The refill list reads well on a small phone.', from: 'Bilal Saad' },
    2: { line: 'Branch staff want to see a day’s pick-ups at a glance.', from: 'Reem Khatib' },
    3: { line: 'Pharmacists would like a list of reasons when they query a refill.', from: null },
  },
  next: {
    1: 'Pharmacist review comes next.',
    2: 'Pick-up and payment come next.',
    3: 'Payment and the branches’ hours come next.',
  },
  notes: {
    1: [
      { list: 'helped', text: 'Short daily answers kept everyone on the same page.', by: 'yousef' },
      { list: 'held_back', text: 'Waiting for test prescriptions from the pharmacists.', by: 'lina' },
      { list: 'try', text: 'Ask for test data a sprint ahead.', by: 'yousef' },
    ],
    2: [
      { list: 'helped', text: 'Pairing on the refill flow kept the reviews short.', by: 'lina' },
      { list: 'try', text: 'Show the pharmacists each story before the review.', by: 'yousef' },
    ],
    3: [
      { list: 'helped', text: 'The pharmacists answered our questions within a day.', by: 'yousef' },
      { list: 'held_back', text: 'The branch list changed twice during the sprint.', by: 'lina' },
      { list: 'try', text: 'Agree the branch list with Wadi Ghaim before planning.', by: 'yousef' },
    ],
  },
  standup: {
    day: '2027-03-09',
    lina: 'Checking the expired prescriptions fix on older phones.',
    told: { 'Tariq Habib': 'Finishing the branch choice on the map.', 'Sami Odeh': 'Writing the pharmacist’s query screen.', 'Dana Yassin': 'Nothing today' },
  },
} as const;

type ReviewPage = { sprint: { id: string }; people: { id: string; name: string }[]; review: { id: string } | null };
type Team = { sprint: { id: string } | null; people: { id: string; name: string; hasAccount: boolean; items: { id: string; done: boolean }[] }[] };
type Mine = { sprint: { id: string }; personId: string; items: { id: string; done: boolean }[]; answer: { version: number } | null } | null;

/** Plays the ceremonies' history. `as` calls a route as a person; `day` pins the project's day for the calls that follow. */
export async function playCeremonies(o: { projectId: string; as: (who: CeremonyPerson) => Call; day: (on: string) => void }): Promise<void> {
  const { projectId } = o;
  const yousef = o.as('yousef');
  for (const s of PLAYED_SPRINTS) {
    o.day(s.endsOn);
    const page = await yousef<ReviewPage>('sprintReview.get', { projectId, number: s.number }, 'query');
    const person = (name: string) => page.people.find((p) => p.name === name)!.id;
    const review = await yousef<{ id: string }>(
      'sprintReview.save',
      { projectId, sprintId: page.sprint.id, heldOn: s.endsOn, people: ['Layla Haddad', 'Yousef Karim', 'Reem Khatib', 'Tariq Habib', 'Dana Yassin', 'Sami Odeh', 'Lina Farouk'].map(person), nextLine: CEREMONY_WORDS.next[s.number], version: null },
      'mutation',
    );
    const feedback = CEREMONY_WORDS.feedback[s.number];
    await yousef('sprintReview.addFeedback', { projectId, reviewId: review.id, line: feedback.line, fromPersonId: feedback.from ? person(feedback.from) : null }, 'mutation');
    const retro = await yousef<{ id: string }>('retrospective.save', { projectId, sprintId: page.sprint.id, heldOn: s.endsOn, version: null }, 'mutation');
    for (const note of CEREMONY_WORDS.notes[s.number]) await o.as(note.by)('retrospective.addNote', { projectId, retrospectiveId: retro.id, list: note.list, text: note.text }, 'mutation');
  }

  // The stand-up of Tuesday 9 March 2027.
  o.day(CEREMONY_WORDS.standup.day);
  const lina = o.as('lina');
  const mine = await lina<Mine>('standup.mine', { projectId }, 'query');
  if (mine) {
    for (const item of mine.items.filter((i) => !i.done)) await lina('commitments.checkIn', { projectId, taskId: item.id, personId: mine.personId, confidence: 'sure' }, 'mutation');
    await lina('standup.answer', { projectId, sprintId: mine.sprint.id, personId: null, todayLine: CEREMONY_WORDS.standup.lina, stuck: [], version: mine.answer?.version ?? null }, 'mutation');
  }
  const team = await yousef<Team>('standup.team', { projectId }, 'query');
  for (const [name, line] of Object.entries(CEREMONY_WORDS.standup.told)) {
    const p = team.people.find((x) => x.name === name)!;
    for (const item of p.items.filter((i) => !i.done)) await yousef('commitments.checkIn', { projectId, taskId: item.id, personId: p.id, confidence: 'likely' }, 'mutation');
    await yousef('standup.answer', { projectId, sprintId: team.sprint!.id, personId: p.id, todayLine: line, stuck: [], version: null }, 'mutation');
  }
}
