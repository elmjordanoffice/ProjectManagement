/** What the demo's server said of a closed project's closure pack on 10 March 2027: from its draft to the client's answer, and as its link opens it. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/p4-pack.json';
import type { Answers } from '../served';
import { around } from './outgoing';

type Out = AppRouterOutputs['closurePack'];
type Page = Out['get'];
export type Managed = Extract<Page, { view: 'manager' }>;
export type Shared = Extract<Page, { view: 'shared' }>;
type Shelf = AppRouterOutputs['shelf']['covers']['covers'];

const all = captured as unknown as {
  draft: Managed;
  offers: Out['offers'];
  shelf: Shelf;
  approved: Managed;
  link: Out['openLink'];
  links: Out['links'];
  sending: Out['sendOptions'];
  sent: Managed;
  toAnswer: Shared;
  accepted: Managed;
  answered: Shared;
  list: Out['list'];
};
export const pack = all;

export const project: Answers = {
  ...around,
  'closurePack.offers': all.offers,
  /** What is still open of the registers: of a project that is closing, one risk. */
  'closurePack.entries': [{ id: 'r1', title: 'The clinics’ tablets may not hold the next version of the browser', kind: 'risk', flagged: true }] satisfies Out['entries'],
  'closurePack.sendOptions': all.sending,
  'closurePack.links': { ...all.links, links: [] },
  'closurePack.list': all.list,
  'closurePack.packages': [],
  'shelf.covers': { covers: all.shelf },
};
