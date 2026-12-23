/**
 * The contract's own words, for the panels its sources open. Every text stands here as it stands in the document (`packages/db/seed/contract.ts`), and `check.mjs` fails when
 * one doesn't. A sentence may be shortened, and then it says so with an ellipsis; its subject is never dropped, because a clause about one thing isn't a clause about another.
 */
import { CLAUSES } from '../parts/controls.mjs';

const page = (n) => `Services agreement, page ${n}`;
Object.assign(CLAUSES, {
  2.4: [page(1), 'Anything not described in this clause or in Annex A <mark>is outside the scope of this Agreement</mark> and may be added only through clause 10.'],
  3.1: [page(2), 'This Agreement starts on <mark>10 January 2027 (“the Start Date”)</mark> and ends twelve (12) months after Go-live, at the end of the warranty period.'],
  4.1: [page(2), 'The Supplier shall deliver: (a) the solution design document; (b) the Portal release for user acceptance testing; <mark>(c) the production release; (d) the training materials; and (e) the operations handbook</mark>.'],
  4.2: [page(2), 'The solution design document is <mark>due forty-five (45) days after the Start Date</mark>.'],
  5.1: [page(2), 'The Client shall name a project sponsor and a single point of contact <mark>within five (5) working days</mark> of the Start Date.'],
  5.2: [page(2), 'The Client shall provide access to test environments of the hospital information system <mark>within twenty (20) working days</mark> of the Start Date.'],
  7.2: [page(3), '<mark>The Portal release is accepted when</mark> it passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects.'],
  7.3: [page(3), 'If the Client does not respond within the period in clause 7.1, <mark>the deliverable is deemed accepted</mark>.'],
  8.1: [page(3), 'The total fee is <mark>SAR 4,800,000</mark> (four million eight hundred thousand Saudi riyals), <mark>excluding VAT</mark>.'],
  8.3: [page(3), 'The Client shall pay each valid invoice <mark>within forty-five (45) days</mark> of receipt.'],
  9.1: [page(3), 'If Go-live is delayed beyond the date in clause 4.4 for reasons attributable to the Supplier, the Supplier shall pay a penalty of <mark>0.5% of the total fee for each week of delay</mark>.'],
  9.2: [page(3), 'Penalties under this clause <mark>shall not exceed 10% of the total fee</mark>.'],
  10.1: [page(4), 'Either party may request a change in writing. The Supplier shall assess its effect on scope, schedule and fees <mark>within ten (10) working days</mark>.'],
  10.2: [page(4), 'No change is binding <mark>until both parties have signed a change order</mark>.'],
});
export { CLAUSES };
