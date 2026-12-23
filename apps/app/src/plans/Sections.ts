import type { PlanKind } from '@almodeer/domain';
import type { Messages } from '@almodeer/i18n';

export interface SectionWords {
  title: string;
  why: string;
  columns?: Record<string, string>;
}

/** A section's heading, the line that says why it matters, and its column names. */
export function sectionWords(m: Messages, kind: PlanKind, key: string): SectionWords {
  return (m.planSections[kind] as Record<string, SectionWords>)[key]!;
}
