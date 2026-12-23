/** What needs the person, counted as matters: the same number on the page, in the sidebar and on the phone. */
import { env, L, count } from '../lib/env.mjs';
import { stones } from '../draw/marks.mjs';

/** The strip: one stone a matter, in the order of the page. A settled matter takes its stone with it. */
export const strip = (states) => {
  const n = states.length; return n ? `<span class="mcount"><span class="${env.size === 'phone' ? 't-note' : 't-body'} m5">${needs(n)}</span>${stones(states)}</span>` : '';
};
/**
 * The deck: one matter in the hand. Its large words stand over its card, the proof is on it and the action is at the thumb.
 * The next card shows at the reading side; its words appear as it comes in. The stones above it are its buttons: each says which
 * of how many it is and what it is about, so nothing here needs a swipe. In the app the deck is adjustable too (increment and
 * decrement), and moving it reads out the new card's heading.
 */
const leaf = ({ title, body, foot, id }, i, _, at = 0) => `<article class="leaf" data-card="${id}"${i === at ? '' : ' inert aria-hidden="true"'}><${i ? 'h2' : 'h1'} class="t-lead" tabindex="-1">${title.map((l) => `<span>${l}</span>`).join(' ')}</${i ? 'h2' : 'h1'}><div class="card"><div>${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}</div></article>`;
export const needs = (n) => count(n, ['thing needs you', 'things need you'], ['أمر واحد بحاجة إليك', 'أمران بحاجة إليك', 'أمور بحاجة إليك', 'أمرًا بحاجة إليك', 'أمر بحاجة إليك']);
export const deck = (cards, states, at = 0) => `<div class="mcount" style="padding-inline:20px;justify-content:space-between"><span class="t-note m5">${needs(cards.length)}</span>${cards.length > 1 ? `<span class="dots" role="group" aria-label="${L('Which one', 'أيها')}">${states.map((x, i) => `<button data-do="card:${i}" data-key="card:${i}"${i === at ? ' aria-current="true"' : ''} aria-label="${L(`${i + 1} of ${cards.length}`, `${i + 1} من ${cards.length}`)}: ${cards[i].title.join(' ').replace(/<[^>]+>/g, '')}"><span>${stones([x], { still: true })}</span></button>`).join('')}</span>` : ''}</div><div class="deck" data-deck role="group" aria-label="${L('What needs you', 'ما يحتاج إليك')}" data-at="${at}">${cards.map((c, i) => leaf(c, i, cards, at)).join('')}</div>`;
/** A quiet line of undated work: how many, of what, and the way in. */
export const quietRow = ([n, words, to]) => `<li><a class="row" href="${to ? `${to}${location.hash}` : '#'}"><span class="t-name num" style="width:${env.size === 'phone' ? 2.25 : 2.75}rem">${n}</span><span class="grow nm" style="font-weight:500">${words}</span></a></li>`;
