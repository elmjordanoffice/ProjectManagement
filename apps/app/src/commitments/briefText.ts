/**
 * A meeting brief as a page to print or save as PDF, and as plain text to paste into notes (UX-41).
 * Both carry what the brief's page shows and nothing else. The brief holds no people prompts, which
 * stay private to the project manager on Overview, so none can reach a printout or a paste. When
 * Deputy chose the difficult topic, the line saying it is coaching for the reader and never sent
 * to anyone goes with it, so the suggested opening is not mistaken for words to send.
 */
import { BRIEF_SECTIONS } from '@almodeer/domain';
import { interpolate, partsWords, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { fontFamily } from '@almodeer/tokens';
import { day } from '../plan/format';
import { briefTitle, briefWho } from './briefWords';
import type { Brief, BriefItem } from './data';

/** The words an item is known by: the commitment's name, the obligation, or the issue's title. */
export function itemName(item: BriefItem): string {
  return item.source === 'commitment' ? item.name : item.source === 'obligation' ? item.description : item.title;
}

/** What the page shows under an item's name, each line in parts, and the status at the end of its row. */
export interface ItemDetails {
  lines: string[][];
  status: string | null;
}

export interface BriefDocument {
  locale: Locale;
  eyebrow: string;
  title: string;
  composed: string;
  topic: {
    heading: string;
    name: string | null;
    parts: { label: string | null; text: string }[];
    notes: string[];
  };
  sections: { heading: string; items: ({ name: string } & ItemDetails)[]; empty: string | null; more: string | null }[];
}

/** The brief as the page reads it, in the reader's language. `details` gives each item's lines, as the page words them. */
export function briefDocument(locale: Locale, m: Messages, brief: Brief, details: (item: BriefItem) => ItemDetails): BriefDocument {
  const who = briefWho(locale, m, brief);
  const topic = brief.topic;
  const all = Object.values(brief.sections).flat();
  const item = topic && 'ref' in topic ? all.find((i) => i.ref === topic.ref) : undefined;
  let parts: BriefDocument['topic']['parts'] = [];
  const notes: string[] = [];
  if (topic === null) parts = [{ label: null, text: m.brief.noTopic }];
  else if (topic.by === 'deputy' && topic.state === 'working') parts = [{ label: null, text: m.brief.topicWorking }];
  else if (topic.by === 'deputy') {
    parts = [
      { label: m.brief.why, text: topic.why },
      { label: m.brief.opening, text: topic.opening },
    ];
    notes.push(m.brief.topicByDeputy);
    if (topic.handWritten) notes.push(partsWords(locale).demo.said);
    if (topic.outOfDate) notes.push(m.brief.outOfDate);
  } else {
    parts = [{ label: null, text: m.brief.rules[topic.rule] }];
    notes.push(topic.deputyFailed ? m.brief.byRuleFailed : m.brief.byRule);
  }
  return {
    locale,
    eyebrow: interpolate(m.brief.eyebrow, { date: day(locale, brief.meetsOn) }),
    title: briefTitle(locale, m, brief),
    composed: interpolate(m.brief.composed, { date: day(locale, brief.today) }),
    topic: { heading: m.brief.topicTitle, name: item ? itemName(item) : null, parts, notes },
    sections: BRIEF_SECTIONS.map((section) => {
      const items = brief.sections[section];
      const more = brief.more[section];
      return {
        heading: interpolate(m.brief.sections[section], { who }),
        items: items.map((i) => ({ name: itemName(i), ...details(i) })),
        empty: items.length === 0 ? m.brief.nothing : null,
        more: more > 0 ? pluralise(locale, m.brief.more, more) : null,
      };
    }),
  };
}

/** Plain text: a heading per part, each item on a bulleted line with its details indented under it. */
export function briefText(doc: BriefDocument): string {
  const out = [doc.title, doc.eyebrow, doc.composed, '', doc.topic.heading];
  if (doc.topic.name) out.push(doc.topic.name);
  for (const p of doc.topic.parts) out.push(p.label ? `${p.label}: ${p.text}` : p.text);
  out.push(...doc.topic.notes);
  for (const section of doc.sections) {
    out.push('', section.heading);
    if (section.empty) out.push(section.empty);
    for (const i of section.items) {
      out.push(`• ${i.name}`);
      for (const line of i.lines) out.push(`  ${line.join(' · ')}`);
      if (i.status) out.push(`  ${i.status}`);
    }
    if (section.more) out.push(section.more);
  }
  return out.join('\n');
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A name or phrase that keeps its own direction inside a line of the other language. */
const bdi = (s: string) => `<bdi>${escape(s)}</bdi>`;

/**
 * An A4 page in the reader's language and direction. Arabic uses the IBM Plex Sans Arabic faces the
 * app loads (app/_layout.tsx), one family per weight, as the printing frame borrows them from the
 * app; Latin uses each platform's own face, as on screen.
 */
export function briefHtml(doc: BriefDocument): string {
  const ar = doc.locale === 'ar';
  const regular = ar ? `IBMPlexSansArabic_400Regular, ${fontFamily.systemWeb}` : fontFamily.systemWeb;
  const strong = ar ? `IBMPlexSansArabic_600SemiBold, ${fontFamily.systemWeb}` : fontFamily.systemWeb;
  // Each Arabic face is one weight, so it is not thickened again; the system face takes a real weight.
  const strongWeight = ar ? 'normal' : '600';
  const topic = doc.topic;
  const sections = doc.sections
    .map(
      (s) => `<section><h2>${escape(s.heading)}</h2>${s.empty ? `<p class="muted">${escape(s.empty)}</p>` : ''}${
        s.items.length > 0
          ? `<ul>${s.items
              .map(
                (i) =>
                  `<li><p class="name" dir="auto">${escape(i.name)}</p>${i.lines.map((line) => `<p class="muted">${line.map(bdi).join(' · ')}</p>`).join('')}${
                    i.status ? `<p class="status">${bdi(i.status)}</p>` : ''
                  }</li>`,
              )
              .join('')}</ul>`
          : ''
      }${s.more ? `<p class="muted">${escape(s.more)}</p>` : ''}</section>`,
    )
    .join('');
  return `<!doctype html>
<html lang="${doc.locale}" dir="${ar ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<title>${escape(doc.title)}</title>
<style>
@page { size: A4; margin: 16mm 18mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #1D1D1F; background: #FFFFFF; font-family: ${regular}; font-size: 11pt; line-height: ${ar ? 1.7 : 1.45}; }
h1, h2, .name, .label { font-family: ${strong}; font-weight: ${strongWeight}; }
h1 { font-size: 20pt; line-height: 1.25; margin: 2pt 0 4pt; }
/* A name in the other language stands at the page's own start, over the lines that are about it, as on screen. */
h1, .name { text-align: ${ar ? 'right' : 'left'}; }
h2 { font-size: 13pt; margin: 18pt 0 6pt; break-after: avoid; }
p { margin: 0; }
.eyebrow, .muted { color: #6E6E73; }
.eyebrow { font-size: 9.5pt; }
.topic { margin-top: 14pt; padding: 10pt 12pt; border: 1pt solid #D2D2D7; border-radius: 6pt; break-inside: avoid; }
.topic h2 { margin-top: 0; }
.topic .name { font-size: 12pt; margin-bottom: 4pt; }
.topic p + p { margin-top: 4pt; }
.label { display: block; font-size: 9pt; color: #6E6E73; }
.note { font-size: 9.5pt; color: #6E6E73; }
ul { list-style: none; margin: 0; padding: 0; border-top: 0.75pt solid #E5E5EA; }
li { padding: 6pt 0; border-bottom: 0.75pt solid #E5E5EA; break-inside: avoid; }
li .muted { font-size: 9.5pt; }
.status { font-size: 9.5pt; margin-top: 2pt; }
</style>
</head>
<body>
<p class="eyebrow">${escape(doc.eyebrow)}</p>
<h1 dir="auto">${escape(doc.title)}</h1>
<p class="muted">${escape(doc.composed)}</p>
<div class="topic"><h2>${escape(topic.heading)}</h2>${topic.name ? `<p class="name" dir="auto">${escape(topic.name)}</p>` : ''}${topic.parts
    .map((p) => (p.label ? `<p><span class="label">${escape(p.label)}</span><span dir="auto">${escape(p.text)}</span></p>` : `<p dir="auto">${escape(p.text)}</p>`))
    .join('')}${topic.notes.map((n) => `<p class="note">${escape(n)}</p>`).join('')}</div>
${sections}
</body>
</html>`;
}
