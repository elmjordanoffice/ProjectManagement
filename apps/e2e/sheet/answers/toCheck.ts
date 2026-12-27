import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Answers } from '../served';

type Asked = AppRouterOutputs['knowledge']['askedOfMe'];

const asks: Asked = [
  { id: 'k1', kind: 'guide', title: 'Getting a hosting environment approved at Qamar Health Cluster', fields: null, version: 1, asked: { by: 'Lina Barakat', byMe: false, on: '2027-03-04' } },
  { id: 'k2', kind: 'term', title: 'Handover', fields: { ar: 'التسليم', en: 'Handover', note: null, definition: 'The day the client takes the app over from us.' }, version: 1, asked: { by: 'Sami Odeh', byMe: false, on: '2027-03-08' } },
];

/** What colleagues asked the reader to check in the Library: the first alone, or both. */
export const toCheck = (n: 1 | 2): Answers => ({ 'knowledge.askedOfMe': asks.slice(0, n) });
