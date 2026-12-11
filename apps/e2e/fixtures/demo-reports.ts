/**
 * HAND-WRITTEN TEST ANSWERS for Deputy's words around a report's figures (`draft_report`), for the
 * demo project (docs/reports-and-sponsor.md section 18.2). A person wrote them for the end-to-end
 * tests and the screenshot matrix; they are not model output and must never be presented as
 * Deputy's work. Runs they answer record the model as "hand-written-e2e-fixture", and the app labels
 * the words as test text written by hand.
 *
 * One answer for each report kind that holds a summary: the sponsor's one-page summary holds the
 * sponsor home's blocks only (section 12.2), so Deputy is not asked for it. The 11 March client progress report carries the words of section
 * 18.2 in English and in Arabic, each citing the milestone lines; its Arabic answer holds one point
 * with a date its lines do not hold, which code drops ("Kept 3, dropped 1"). Answers find the lines
 * they cite by phrases in what the server sends (E1…), so they stay valid whatever numbers the
 * report's lines get; a part whose line is not in the report is left out.
 */
import type { AiRequest } from '@almodeer/ai';

const arabic = (request: AiRequest<unknown>) => /\bin Arabic\b/.test(request.instruction);

/** The report's numbered lines, as the server sent them. */
const linesOf = (documents: string) =>
  documents
    .split('\n')
    .filter((l) => /^E\d+: /.test(l))
    .map((l) => ({ ref: l.slice(0, l.indexOf(':')), text: l.slice(l.indexOf(':') + 2) }));

/** The kind of report, from its name on the first line, in either language. */
const KINDS: [string, RegExp][] = [
  ['client_progress', /^(Client progress report|تقرير التقدّم للعميل)\./],
  ['weekly_status', /^(Weekly status|تقرير الحالة الأسبوعي)\./],
  ['monthly', /^(Monthly report|التقرير الشهري)\./],
  ['steering_pack', /^(Steering committee pack|ملف اللجنة التوجيهية)\./],
  ['milestone_closure', /^(Milestone and closure report|تقرير المعلَم والإغلاق)\./],
];

/** The slides of a steering committee pack, as the instruction lists them. */
const slidesOf = (instruction: string) => [...instruction.matchAll(/^ {2}([a-z_]+): (.+)$/gm)].map((m) => m[1]!);

type Part = { text: string; refs: (string | undefined)[] };

/** Keeps the parts whose lines are in the report, so an answer never cites a line it was not given. */
const cited = (parts: Part[]) => parts.filter((p) => p.refs.length > 0 && p.refs.every((r) => r !== undefined)).map((p) => ({ text: p.text, refs: p.refs as string[] }));

export const DEMO_REPORTS = {
  draft_report: (request: AiRequest<unknown>) => {
    const lines = linesOf(request.documents);
    const find = (phrase: string) => lines.find((l) => l.text.includes(phrase))?.ref;
    const first = lines[0]?.ref;
    const ar = arabic(request);
    const kind = KINDS.find(([, name]) => name.test(request.documents))?.[0] ?? 'weekly_status';
    const kickoff = find('Project kick-off');
    const design = find('Solution design accepted');
    const integration = find('Integration complete');
    const designWords: Part = {
      text: ar ? 'كان موعد Solution design accepted في 7 مارس 2027، ولم يُقبَل بعد.' : 'Solution design accepted was due on 7 March 2027 and is not yet accepted.',
      refs: [design],
    };

    switch (kind) {
      case 'client_progress': {
        const summary = cited([
          {
            text: ar
              ? 'أُنجز Project kick-off في 17 يناير 2027. وكان موعد Solution design accepted في 7 مارس 2027، ولم يُقبَل بعد.'
              : 'Project kick-off was completed on 17 January 2027. Solution design accepted was due on 7 March 2027 and is not yet accepted.',
            refs: [kickoff, design],
          },
        ])[0] ?? { text: '', refs: [] };
        const points = cited([
          { text: ar ? 'Integration complete هو المعلَم التالي، وموعده 30 أبريل 2027.' : 'Integration complete is the next milestone, due on 30 April 2027.', refs: [integration] },
          { text: ar ? 'يعرض هذا التقرير ما على كل جانب تجاه الآخر.' : 'This report sets out what each side owes the other.', refs: [first] },
          // The one Arabic point with a date its lines do not hold: the check drops it.
          ...(ar ? [{ text: 'يُتوقَّع قبول التصميم في 21 مارس 2027.', refs: [design] }] : []),
        ]);
        return { summary, points, slides: [] };
      }
      case 'steering_pack': {
        const slides = slidesOf(request.instruction).flatMap((slide) =>
          cited([{ text: ar ? 'تُعرض في هذه الشريحة أرقام المشروع كما حسبها التطبيق.' : 'This slide shows the project’s figures as Almodeer computed them.', refs: [first] }]).map((p) => ({ slide, ...p })),
        );
        return { summary: cited([designWords])[0] ?? { text: '', refs: [] }, points: [], slides };
      }
      case 'milestone_closure':
        return {
          summary: cited([{ text: ar ? 'يعرض هذا التقرير المعالم وما يتبعها.' : 'This report sets out the milestones and what follows them.', refs: [first] }])[0]!,
          points: cited([{ text: ar ? 'أُنجز Project kick-off في 17 يناير 2027.' : 'Project kick-off was completed on 17 January 2027.', refs: [kickoff] }]),
          slides: [],
        };
      default:
        // The weekly status and the monthly report.
        return {
          summary: cited([designWords])[0] ?? cited([{ text: ar ? 'تُعرض أدناه حالة المشروع ومعالمه.' : 'The project’s status and milestones are set out below.', refs: [first] }])[0]!,
          points: cited([{ text: ar ? 'Integration complete هو المعلَم التالي، وموعده 30 أبريل 2027.' : 'Integration complete is the next milestone, due on 30 April 2027.', refs: [integration] }]),
          slides: [],
        };
    }
  },
};
