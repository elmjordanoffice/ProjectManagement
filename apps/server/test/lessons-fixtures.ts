/**
 * Hand-written answers for Deputy's lesson drafts since last time (docs/knowledge-and-archive.md
 * sections 13.1, 13.3 and 21.2): two lessons from a change request signed, one whose words hold only
 * what its source holds and one whose words hold "SAR 50,000", which no source holds, so it is dropped
 * as every draft that adds a figure is. Neither has a field for a cost or saving: the output schema has
 * none. Written by us, as demo data.
 */
import type { RegistersUpdateOutput } from '@almodeer/ai';

/** The change request signed that both lessons cite, as the evidence since last time gives it. */
export const SIGNED_REQUEST = {
  id: '00000000-0000-7000-8000-000000000701',
  label: 'CR-2',
  text: 'Add a results history screen.',
  outcome: 'signed',
  on: '2026-10-22',
};

/** Deputy's answer since last time, citing the request as R1. */
export function lessonAnswer(): RegistersUpdateOutput {
  const base = { risks: [], assumptions: [], issues: [], dependencies: [], benefits: [], changes: [] };
  return {
    ...base,
    lessons: [
      {
        title: 'A results history screen was asked for after the design was approved.',
        whatHappened: 'CR-2 added a results history screen, signed on 22 October 2026.',
        learned: 'History screens are part of what patients expect from a results app.',
        nextTime: 'Ask about history screens before the design is approved.',
        refs: ['R1'],
        why: 'The signed change request shows the screen was asked for late.',
      },
      {
        title: 'The history screen cost more than planned.',
        whatHappened: 'CR-2 added a results history screen that cost SAR 50,000 beyond the plan.',
        learned: 'Late screens cost more.',
        nextTime: 'Price history screens in the first estimate.',
        refs: ['R1'],
        why: 'The signed change request shows the extra work.',
      },
    ],
  };
}
