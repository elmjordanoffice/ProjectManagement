import { ar, clauseLabel, en, interpolate, type Locale, type Messages } from '@almodeer/i18n';

type Labels = Messages['plans']['labels'];
const KEYS = ['documentClause', 'documentPage', 'clause', 'manual', 'answer'] as const satisfies readonly (keyof Labels)[];

/** A label template as a pattern: "{title}, clause {ref}" matches "Annex B, clause 2" and keeps the parts. */
function patternOf(template: string): RegExp {
  const escaped = template.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\{(\w+)\}/g, '(?<$1>.+)')}$`);
}

const PATTERNS = [en, ar].flatMap((m) => KEYS.map((key) => ({ key, pattern: patternOf(m.plans.labels[key]) })));

/**
 * A plan's source label in the interface's language (UX-70). A plan keeps the labels it was drafted
 * with, so a plan written in English says "Clause 2.1" even on an Arabic page; this reads the label
 * back with either language's wording and says it again in the reader's: "البند 2.1". A label it
 * does not recognise is shown as it was written.
 */
export function refLabel(locale: Locale, m: Messages, label: string): string {
  for (const { key, pattern } of PATTERNS) {
    const match = pattern.exec(label);
    if (!match) continue;
    const parts = match.groups ?? {};
    // An annex is named in the reader's language, and any other title keeps its own direction inside the words.
    return interpolate(m.plans.labels[key], parts.title ? { ...parts, title: clauseLabel(locale, parts.title) } : parts);
  }
  return label;
}

/** The clause that a stored label names, and its document where that isn't the contract itself. Null for a label that names no clause. */
export function clauseIn(label: string): { clause: string; title: string | null } | null {
  for (const { key, pattern } of PATTERNS) {
    if (key !== 'clause' && key !== 'documentClause') continue;
    const parts = pattern.exec(label)?.groups;
    if (parts?.ref) return { clause: parts.ref, title: parts.title ?? null };
  }
  return null;
}
