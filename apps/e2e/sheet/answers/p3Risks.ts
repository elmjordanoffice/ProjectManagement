/** What the demo project's server said of its registers on 10 March 2027 to four of its people, for the stories of Risks and issues. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from './p3-risks.json';
import others from './p3-risksRoles.json';
import rehearsed from './p3-rehearsal.json';
import type { Answers } from '../served';

type Out = AppRouterOutputs;
interface Said {
  'projects.list': Out['projects']['list'];
  'projects.people': Out['projects']['people'];
  'registers.entries': Out['registers']['entries'];
  'registerPages.links': Out['registerPages']['links'];
  'registers.proposals': Out['registers']['proposals'];
  'gaps.list': Out['gaps']['list'];
  'drafting.state': Extract<Out['drafting']['state'], { visible: true }>;
  'matters.questions': Out['matters']['questions'];
  'reading.findings': Out['reading']['findings'];
  'dates.view': Out['dates']['view'];
}
export type Entry = Out['registers']['entries']['entries'][number];
type Details = Record<string, Out['registers']['entry']>;

const details = (of: Details) => ({ entryId }: { entryId: string }) => of[entryId] ?? null;
/** Nobody has said anything yet, unless the answers hold it. */
const threads = (of: Record<string, unknown>) => ({ subjectId }: { subjectId: string }) => of[subjectId] ?? { canWrite: true, comments: [] };
const read = (of: { 'registers.entry': unknown } & Record<string, unknown>, comments: Record<string, unknown> = {}) => ({ ...of, 'registers.entry': details(of['registers.entry'] as Details), 'comments.list': threads(comments) });

const lesson = [{ lessonId: '01a2309e-1111-7000-8000-000000000001', title: 'Ask for the hosting approval in the first week.', projectName: 'Qamar lab results app', costOrSaving: { kind: 'cost', amountMinor: 6_400_000, currency: 'SAR', how: null } }];

/** The project manager's own. */
export const said = {
  ...read(captured as never, captured['comments.list']),
  'rehearsal.get': { rehearsal: rehearsed['rehearsal.get'] },
  'whatIf.get': rehearsed['whatIf.get'],
  'lessons.riskOrigin': () => null,
  'lessons.forRisk': lesson,
} as unknown as Said & Answers;

type Person = keyof typeof others;
/** The same project as the owner of a risk, the sponsor or the client reads it: what only the managers read is refused by leaving it out. */
export const as = (who: Person): Answers => ({ ...said, ...read(others[who] as never), 'registers.proposals': { proposals: [] }, 'gaps.list': null, 'drafting.state': { visible: false } });

export const project = said['projects.list'][0]!;
export const entries = said['registers.entries'];
/** Archived: nobody changes anything any more, comments included. */
export const finished: Answers = {
  'projects.list': [{ ...project, archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' }],
  'comments.list': (asked: { subjectId: string }) => ({ ...(threads(captured['comments.list'])(asked) as object), canWrite: false }),
};
export const idOf = (label: string) => entries.entries.find((e) => e.label === label)!.id;
export const draft = entries.drafts![0]!;
/** The entries with some of them changed. */
export const with_ = (change: (e: Entry) => Partial<Entry>) => ({ ...entries, entries: entries.entries.map((e) => ({ ...e, ...change(e) }) as Entry) });
export const nothing = { 'registers.entries': { ...entries, entries: [], drafts: [] }, 'registerPages.links': { links: [] }, 'gaps.list': { ...said['gaps.list'], open: [], dismissed: [] } };
