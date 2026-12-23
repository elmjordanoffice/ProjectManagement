/** One question to another company: the question, the fact that makes it matter, and its answers beside each other. */
import { L } from '../lib/env.mjs';
import { answers, choices, src } from './controls.mjs';

export const RECORDED = () => L('Recorded today, with this answer as its source.', 'سُجّلت الإجابة اليوم، وهي المصدر.');

/**
 * An answer stays open to change until the page is left, so an answered question keeps its place and only grows quiet: its reason goes, and the record of it stands under the answers. Where `doing` already says what was done, it is the record.
 * An answer that leaves the plan waiting closes nothing: it is recorded, but the question keeps its full ink, its reason and its place in every count, and `still` says so with the date it is needed by.
 * `size` is `t-title` where the question is a part of its own. `by` is the source of the question itself and stands after it; `note` is a fact with its own source straight after it.
 */
export const question = ({ id, title, by, proof = '', options, plain, stack, chosen, note, still, doing = '', size = 't-name' }) => `<section class="q${chosen && !still ? ' answered' : ''}" aria-labelledby="q-${id}"><div><${size === 't-title' ? 'h2' : 'h3'} class="${size}" id="q-${id}" style="display:inline">${title}</${size === 't-title' ? 'h2' : 'h3'}>${by ? ` ${src(by)}` : ''}</div>${proof}
  ${options || plain ? `<div style="margin-top:14px">${options ? choices(id, options, chosen, { label: title }) : answers(id, plain, chosen, { label: title, stack })}</div>` : ''}
  ${note && (!chosen || still) ? `<p class="t-note mute" style="margin-top:12px">${note}</p>` : ''}${still ? `<p class="t-note" style="margin-top:8px">${still}</p>` : ''}${doing}${chosen && !doing && !still ? `<p class="t-note mute" style="margin-top:8px">${RECORDED()}</p>` : ''}</section>`;

/**
 * The same question wears the same words wherever it is asked. Today and Report both ask this one; an answer in either clears the other.
 * Its answers all say who the report goes to, or, where they stand too narrow for it (`brief`), none of them does.
 */
export const reportsQuestion = (brief = false) => ({
  id: 'reports', title: L('How often is a report owed?', 'كل كم يُرفع التقرير؟'),
  plain: [['weeks', L('Every two weeks', 'كل أسبوعين'), !brief && L('to the client', 'إلى العميل')], ['month', L('Every month', 'كل شهر'), !brief && L('to the steering committee', 'إلى اللجنة التوجيهية')], ['both', L('Both', 'كلاهما'), !brief && L('one to each', 'تقرير لكل جهة')]],
  note: L(`The contract asks for one every two weeks ${src('6.2')} and one every month ${src('B.3')}`, `ينص العقد على تقرير كل أسبوعين ${src('6.2')} وعلى تقرير كل شهر ${src('B.3')}`),
});
