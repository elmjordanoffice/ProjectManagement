/**
 * The frame round a paper page. On a desktop and a tablet it is the kit's own shell, with what these pages need as its props and the shell still holds as fixed words:
 * whose project it is, who is reading, and Knowledge as the place a person is in. On a phone a paper is a page that was opened from another one: its bar has the way back
 * and the document's own name, and the tab bar gives its place to the document's one action, with Deputy where it always is. The tabs come back with the way back.
 */
import './icons.mjs';
import { env, L, phone, typed, keep } from '../lib/env.mjs';
import { deputyStone, icon } from '../lib/html.mjs';
import { bar, face, milestone } from '../draw/marks.mjs';
import { shell, menus } from '../shell.mjs';

const swap = (html, pairs) => pairs.reduce((h, [a, b]) => h.split(a).join(b), html);
/** A finished project's small line: all of it happened, and it ends in a met milestone. */
const finished = () => `<svg width="196" height="16" viewBox="0 0 196 16" class="${env.rtl ? 'turned' : ''}" aria-hidden="true">${bar(1, 188, 8, { h: 4 })}<g style="--paper-here:transparent">${milestone('done', 189, 8, 5)}</g></svg>`;
/** The pages of this set that open one another, and the reference pages one folder up. */
const PLACES = () => [[L('Contract', 'العقد'), 'contract'], [L('Charter and plans', 'الميثاق والخطط'), 'charter'], [L('Documents', 'المستندات'), 'documents'], [L('Reports', 'التقارير المُعدّة'), 'report-approve'], [L('Stages', 'المراحل'), 'pack']];
const wire = (html) => PLACES().reduce((h, [w, f]) => h.replace(new RegExp(`<a href="#" class="(sub[^"]*)"([^>]*)>${w}</a>`), `<a href="${f}.html${location.hash}" class="$1"$2>${w}</a>`), html.replace(/href="(today|plan|rehearsal|risks|report)\.html/g, 'href="../$1.html'));
/** `project` [name, short], `me` [initials, name], `others` the projects its menu offers, `place: 'knowledge'`. */
export function frame(p, body) {
  if (p.nocontract) p = { ...p, golive: `<span>${L('No contract yet', 'لم يُضَف العقد بعد')}</span>` };
  let html = shell({ drafts: 0, ...p }, body); if (p.nocontract) html = html.replace(/(<\/span>)<svg width="196"[\s\S]*?<\/svg>(<span class="g">)/, '$1$2');
  if (p.project) html = swap(html, [['Qamar patient portal', p.project[0]], ['aria-label="QP, ', `aria-label="${p.project[1]}, `], ['aria-hidden="true">QP</span>', `aria-hidden="true">${p.project[1]}</span>`]]);
  if (p.me) html = swap(html, [['Layla Haddad', p.me[1]], ['LH', p.me[0]]]);
  if (html.includes('class="gap" style="margin-top:12px"')) html = html.replace('<a href="#" class="gap" style="margin-top:12px">', `<a href="knowledge.html${location.hash.replace(/&?state=\w+/, '')}" class="gap" style="margin-top:12px">`);
  if (p.place === 'knowledge') { const w = L('Knowledge', 'المعرفة'); html = html.replace(/(<a href="[^"]*") class="gap" style="margin-top:12px">/, '$1 class="gap on" aria-current="page" style="margin-top:12px">').replace(`<a href="#">${icon('BookOpenText', { size: 24 })}<span>${w}`, `<a href="#" class="on" aria-current="page">${icon('BookOpenTextFill', { size: 24 })}<span>${w}`).replace(`${icon('BookOpenText')}<span>${w}`, `${icon('BookOpenTextFill')}<span>${w}`); }
  if (p.finished) html = html.replace(/(<\/span>)<svg width="196"[\s\S]*?<\/svg>(<span class="g">)/, `$1${finished()}$2`);
  return wire(html);
}
/**
 * A paper on a phone. `back` [words, action or href], `name` the document's, `note` its state in one line, `more` the id of its menu, `end` what else stands in the bar.
 * `bar` is what takes the tabs' place: { words, button }. Without one, the tabs stay (`space`).
 */
export function paperFrame(p, body) {
  if (!phone()) return frame(p, body);
  const { back, name, note, more, bar, end = '' } = p; const dep = `<button class="depb" data-deputy aria-label="${L('Deputy', 'النائب')}">${deputyStone(28)}</button>`;
  const top = `<header class="top ptop"><a href="#" class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back}`, `العودة إلى ${p.backAr ?? back}`)}">${icon('CaretLeftBold', { flip: true })}</a><div class="p"><b role="heading" aria-level="1">${name}</b>${note ? `<small>${note}</small>` : ''}</div>${end}${more ? `<button class="sq" data-menu="${more}" aria-haspopup="menu" aria-expanded="false" aria-label="${L('More', 'المزيد')}">${icon('DotsThreeBold', { size: 22 })}</button>` : ''}</header>`;
  const dock = bar ? `<div class="dock" role="region" aria-label="${L('What to do', 'الإجراء')}"><div class="actbar">${bar}</div>${p.deputy === false ? '' : dep}</div>` : '';
  if (!bar && p.space) { const h = frame(p, ''); return `<a class="sr skip" href="#main">${L('Skip to content', 'الانتقال إلى المحتوى')}</a><div class="app">${top}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${h.slice(h.indexOf('<div class="dock">'), h.indexOf('<div class="menu"'))}${menus()}</div>`; }
  return `<a class="sr skip" href="#main">${L('Skip to content', 'الانتقال إلى المحتوى')}</a><div class="app">${top}<main class="page${bar ? '' : ' nobar'}" id="main" tabindex="-1" style="outline:0">${body}</main>${dock}</div>`;
}
/** The page a link opens: no account, no sidebar. The sheet's own head says who it is from, so the line over it holds the language and the file, and whoever is signed in. */
export const linkFrame = ({ bar = '', who = '', end = '' }, body) => `<a class="sr skip" href="#main">${L('Skip to content', 'الانتقال إلى المحتوى')}</a><div class="app link"><header class="ltop"><span class="lwho">${who}</span>${end}<button class="act" data-lang lang="${L('ar', 'en')}">${L('العربية', 'English')}</button></header><main class="page${bar ? '' : ' nobar'}" id="main" tabindex="-1" style="outline:0">${body}</main>${bar && phone() ? `<div class="dock" role="region" aria-label="${L('What to do', 'الإجراء')}"><div class="actbar">${bar}</div></div>` : ''}</div>`;
/** Whoever stands behind a document: a face and a name. */
export const by = (initials, name, side, note) => `<span class="who">${face(initials, side, 'small')}<span class="t-note"><span class="b">${env.rtl ? `<bdi lang="en" class="line">${name}</bdi>` : typed(name)}</span>${note ? `<span class="mute" style="display:block">${keep(note)}</span>` : ''}</span></span>`;
