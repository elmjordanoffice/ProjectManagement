/**
 * Deputy's panel, open beside any page with Ctrl J: what waits for a decision first, each draft's own words, then questions this page can answer, and what Deputy did.
 * What is recorded from a draft is on the page behind at once: the count at its head, and the entry itself.
 * state: (none) four wait · draft, one open · edit, its words being changed · done, recorded · clear, nothing waits · log
 */
import risks from '../../src/risks.mjs';
import { L } from '../../../kit/lib/env.mjs';
import { over, deputy, WAIT } from '../../../kit/sheets-states/moments.mjs';
import { withNew } from '../../../kit/sheets-states/behind.mjs';

const ISSUE = () => ({ id: 'I1', name: WAIT()[0].words, note: L('Dana Yassin · no date yet', '<bdi lang="en">Dana Yassin</bdi> · بلا موعد بعد'), state: 'risk', stateWords: L('Needs attention: no date', 'بحاجة إلى انتباه: بلا موعد') });
export default over(risks, {}, {
  state: (o) => ({ draft: ['draft', 'done', 'edit'].includes(o.state) ? 'issue' : null, editing: o.state === 'edit', settled: o.state === 'done' ? { issue: 'yes' } : null, nothing: o.state === 'clear', fold: { log: o.state === 'log' } }),
  frame: (s) => ({ ...(typeof risks.frame === 'function' ? risks.frame(s) : risks.frame), asks: [['What waits on the hosting approval?', 'ما الذي ينتظر الموافقة على الاستضافة؟'], ['How long did the client take last time?', 'كم استغرق العميل في المرة السابقة؟']], ...(s.nothing ? { drafts: 0 } : {}) }),
  render: (s) => (s.settled?.issue === 'yes' ? withNew(risks.render(s), ISSUE()) : risks.render(s)),
  opens: (s) => () => deputy(s),
});
