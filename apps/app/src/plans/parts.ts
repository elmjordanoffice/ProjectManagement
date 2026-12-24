/** The parts of a plan as its sheet has them: its sections, with a charter's deliverables and milestones as one list of days. */
import { sectionsIn, type PlanContent, type PlanKind, type SectionDef } from '@almodeer/domain';
import { messages, planPageWords, type Locale } from '@almodeer/i18n';

export interface PlanPart {
  key: string;
  defs: readonly SectionDef[];
}

export interface SectionWords {
  title: string;
  why: string;
  columns?: Record<string, string>;
}

/** A section's heading, the line that says why it matters, and its column names. */
export const sectionWordsIn = (locale: Locale, kind: PlanKind, key: string): SectionWords => (messages(locale).planSections[kind] as Record<string, SectionWords>)[key]!;

export function partsOf(kind: PlanKind, content: PlanContent): PlanPart[] {
  const parts: PlanPart[] = [];
  for (const def of sectionsIn(kind, content)) {
    const last = parts.at(-1);
    if (kind === 'charter' && def.key === 'milestones' && last?.key === 'deliverables') parts[parts.length - 1] = { key: 'dates', defs: [...last.defs, def] };
    else parts.push({ key: def.key, defs: [def] });
  }
  return parts;
}

export const partName = (locale: Locale, kind: PlanKind, part: PlanPart): string => (part.key === 'dates' ? planPageWords(locale).sheet.dates : sectionWordsIn(locale, kind, part.key).title);

export const partWith = (parts: readonly PlanPart[], section: string): PlanPart | undefined => parts.find((p) => p.defs.some((d) => d.key === section));
