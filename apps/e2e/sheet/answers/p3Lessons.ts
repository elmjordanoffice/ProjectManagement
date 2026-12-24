/** What the server said of the lab results project's lessons, and of those it offers the clinic portal, for the stories of Decisions and lessons. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from './p3-lessons.json';

export type Lessons = AppRouterOutputs['registers']['entries'];
export type Offers = AppRouterOutputs['lessons']['offers'];

export const lessons = captured.entries as unknown as Lessons;
export const offers = captured.offers as unknown as Offers;
export const NO_LESSONS: Lessons = { ...lessons, entries: [], drafts: [] };

/** What Deputy drafts from a risk that came true, before a manager confirms it. */
export const draft: Lessons['entries'][number] = {
  ...lessons.entries[1]!,
  id: '01a2a6e6-0000-7000-8000-000000000001',
  number: null,
  label: null,
  title: 'The client’s reviewers were on leave when the design was ready.',
  state: 'draft',
  origin: 'deputy',
  why: 'Drafted from the design review’s two late days.',
  raisedOn: '2027-03-09',
  version: 1,
  tags: [],
  scope: 'organisation',
  fields: {
    whatHappened: 'The design reached Qamar in the week two of its three reviewers were on leave.',
    learned: 'A review’s days count only when the reviewers are there.',
    nextTime: 'Ask for the reviewers’ leave dates before the review’s day is set.',
    costOrSaving: null,
  },
} as Lessons['entries'][number];
