/**
 * HAND-WRITTEN stand-in for Deputy's `draft_handover_letter` (docs/closure-and-portfolio.md sections 11 and
 * 12.2): the covering letter of Qamar lab results app's closure pack 1 for Qamar Health Cluster, citing the
 * pack's lines by the numbers the request gives them, found by what each line is. In English, three
 * sentences: the second rests on its line; the first says the pack "hands over" citing the heading line alone,
 * which licenses no state since the review of Phase 5 (finding 3), and the third says the app "serves 14
 * clinics", a figure in none of its lines, so code's checks drop both ("Kept 1, dropped 2"). In Arabic, the
 * first two, of which the second is kept. Any other pack gets one sentence citing its heading line, which the
 * checks drop, so its letter stays code's. Written by us, never model output, and unchanged since they
 * were written but for one word: go-live is «التشغيل», the glossary's own word for it (22 December 2026).
 * Labelled hand-written wherever it shows.
 */
import type { AiRequest } from '@almodeer/ai';

/** The lines of a request, as its documents number them: "H2 (milestone): …". */
function numbered(documents: string) {
  return [...documents.matchAll(/^(H\d+) \(([a-z]+)\): (.*)$/gm)].map((m) => ({ ref: m[1]!, kind: m[2]!, text: m[3]! }));
}

export function demoHandover(request: AiRequest<unknown>): unknown {
  const lines = numbered(request.documents);
  const ar = /Write in Arabic/.test(request.instruction);
  const heading = lines.find((l) => l.kind === 'heading')?.ref ?? 'H1';
  const goLive = lines.find((l) => l.kind === 'milestone' && /^\u2068?(Go-live|التشغيل)/.test(l.text) && /3 (November|نوفمبر) 2026/.test(l.text));
  const qlr = /Qamar lab results app/.test(request.documents) && /Qamar Health Cluster/.test(request.documents);
  if (qlr && goLive) {
    return {
      sentences: ar
        ? [
            { text: 'يُسلِّم هذا الملف تطبيق نتائج المختبر المقدَّم إلى Qamar Health Cluster بموجب الاتفاقية.', refs: [heading] },
            { text: 'قُبل التشغيل في التطبيق في 3 نوفمبر 2026.', refs: [goLive.ref] },
          ]
        : [
            { text: 'This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement.', refs: [heading] },
            { text: 'Go-live was accepted in Almodeer on 3 November 2026.', refs: [goLive.ref] },
            { text: 'The app now serves 14 clinics.', refs: [heading] },
          ],
    };
  }
  return {
    sentences: [{ text: ar ? 'يبيّن هذا الملف ما يُسلَّم في ختام المشروع.' : 'This pack sets out what is handed over at the end of the project.', refs: [heading] }],
  };
}

export const DEMO_HANDOVER = { draft_handover_letter: demoHandover };
