/**
 * Search, and Ask: one field for a name and for a question, open from anywhere with Ctrl K. It belongs to no page, so it stands in the middle over a dimmed one; on a phone it is the whole screen.
 * state: (none) just opened · hosting, a name typed · question · wait · answer · refused · nothing
 */
import today from '../../src/today.mjs';
import { env } from '../../../kit/lib/env.mjs';
import { over, finder, QUESTIONS } from '../../../kit/sheets-states/moments.mjs';

const Q = () => ({ hosting: { q: 'hosting' }, question: { q: QUESTIONS.ask[env.lang] }, wait: { q: QUESTIONS.ask[env.lang], answer: 'wait', scope: 'all' }, answer: { q: QUESTIONS.ask[env.lang], answer: 'yes', scope: 'all' }, refused: { q: QUESTIONS.refused[env.lang], answer: 'no' }, nothing: { q: env.lang === 'ar' ? 'الواجهات القديمة' : 'telehealth' } });
export default over(today, {}, { state: (o) => ({ scope: 'project', ...(Q()[o.state] ?? {}) }), opens: (s) => () => finder(s) });
