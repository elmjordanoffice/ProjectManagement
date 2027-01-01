import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { askSource, formatNumber, frameWords, interpolate, isolate, keptOf, messages } from '@almodeer/i18n';
import {
  AccountMenu,
  Band,
  Brief,
  DeputyDid,
  DeputyPanel,
  Frame,
  opening,
  ProjectMenu,
  SearchAnswer,
  SearchPanel,
  useInFrame,
  useLook,
  Words,
  type Around,
  type Draft,
  type FoundGroup,
  type FrameFacts,
  type InFrame,
  type KeptFold,
  type Opened,
  type PageLink,
  type Person,
  type ProjectChoice,
  type SearchPanelProps,
  type Standing,
} from '@/kit';
import type { GoLiveProps } from '@/drawings';
import {
  BookOpenTextIcon,
  BuildingsIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  GearSixIcon,
  KanbanIcon,
  SquaresFourIcon,
  ListBulletsIcon,
  MapTrifoldIcon,
  PlusIcon,
  PresentationChartIcon,
  ScalesIcon,
  StackIcon,
  SunHorizonIcon,
  UserPlusIcon,
  WarningIcon,
} from '@/ui/icons';
import { went } from '../router';
import { page, useSay, type Stories } from '../story';

/** The frame round a page: its bars at every width, what its buttons open, and what each role sees. The records are the demo project's. */

type Say = (en: string, ar: string) => string;

const TODAY = '2027-03-10';
const QAMAR: GoLiveProps = { today: TODAY, start: '2026-12-01', due: { on: '2027-08-31' }, lands: { plan: '2027-10-05', pace: '2027-12-08' } };
const WADI: GoLiveProps = { today: TODAY, start: '2026-11-22', due: { on: '2027-07-29' }, lands: { plan: '2027-07-15', pace: '2027-07-20' } };
const LAB: GoLiveProps = { today: TODAY, start: '2026-05-03', due: { on: '2026-09-30' }, lands: { plan: null, pace: null }, metOn: '2026-10-28' };
const LONG = 'National appointments and referrals platform for the health clusters of the central and eastern regions';
const LONG_AR = 'منصة المواعيد والإحالات الوطنية للتجمعات الصحية في المنطقتين الوسطى والشرقية';

const LAYLA: Person = { name: 'Layla Haddad', initials: 'LH', side: 'you' };
const YOUSEF: Person = { name: 'Yousef Karim', initials: 'YK', side: 'us' };
const RAMI: Person = { name: 'Rami Aoun', initials: 'RA', side: 'vendor' };

const link = (id: string, words: string): PageLink => ({ id, words, href: `/plan/${id}` });

/** The app's words in the story's language, so that every page here is one the app has, by its own name. */
const wordsOf = (say: Say) => messages(say('en', 'ar') as 'en' | 'ar');

const planPages = (say: Say) => {
  const { nav, money, registerPages } = wordsOf(say);
  return {
    schedule: link('schedule', nav.plan),
    contract: link('contract', nav.contract),
    documents: link('documents', nav.documents),
    scope: link('scope', registerPages.pages.scope),
    plans: link('plans', nav.plans),
    budget: link('budget', money.nav.budget),
    team: link('team', nav.team),
    risks: link('risks', registerPages.pages.risks),
  };
};

/** What each has a line for in the demo project: the pages of Plan, and of Run and Report. */
interface Offered {
  plan: (keyof ReturnType<typeof planPages>)[];
  run: ('tasks' | 'commitments' | 'conversation' | 'meetings' | 'decisions')[];
  report: ('reports' | 'stages' | 'health')[];
}
const MANAGER: Offered = {
  plan: ['schedule', 'contract', 'scope', 'plans', 'budget', 'team', 'risks'],
  run: ['tasks', 'commitments', 'conversation', 'meetings', 'decisions'],
  report: ['reports', 'stages', 'health'],
};
export const TEAM: Offered = { plan: ['schedule', 'documents', 'plans', 'team'], run: ['tasks', 'commitments', 'conversation', 'meetings', 'decisions'], report: ['stages'] };
export const SPONSOR: Offered = { ...TEAM, run: ['commitments', 'meetings', 'decisions'] };
export const GUEST: Offered = { plan: ['documents', 'team'], run: ['commitments', 'meetings'], report: ['stages'] };

export function factsOf(say: Say, { plan, run, report }: Offered, more: Partial<FrameFacts> = {}): FrameFacts {
  const m = wordsOf(say);
  const pages = planPages(say);
  const running = { tasks: m.nav.tasks, commitments: m.nav.commitments, conversation: m.conversation.title, meetings: m.nav.meetings, decisions: m.money.nav.decisions };
  const reporting = { stages: m.nav.stages, reports: m.reports.page.title, health: m.sponsor.report.pages.health };
  return {
    around: { kind: 'project', name: 'Qamar patient portal', initials: 'QP', goLive: QAMAR },
    spaces: [
      { id: 'today', words: say('Today', 'اليوم'), href: '/', icon: SunHorizonIcon, pages: [] },
      { id: 'plan', words: say('Plan', 'الخطة'), href: '/plan', icon: MapTrifoldIcon, pages: plan.map((id) => pages[id]) },
      {
        id: 'run',
        words: say('Run', 'التنفيذ'),
        href: '/run',
        icon: KanbanIcon,
        pages: run.map((id) => link(id, running[id])),
      },
      { id: 'report', words: say('Report', 'التقارير'), href: '/report', icon: PresentationChartIcon, pages: report.map((id) => link(id, reporting[id])) },
    ],
    others: [{ id: 'knowledge', words: say('Knowledge', 'المعرفة'), href: '/knowledge', icon: BookOpenTextIcon }],
    here: { space: 'today' },
    needs: 4,
    deputy: { waiting: 4 },
    me: LAYLA,
    ...more,
  };
}

function projectsOf(say: Say): ProjectChoice[] {
  return [
    { id: 'qamar', name: 'Qamar patient portal', state: { stone: 'risk', words: say('At risk', 'معرّض للخطر') }, goLive: QAMAR, finished: false },
    { id: 'wadi', name: 'Wadi Ghaim refill app', state: { stone: 'done', words: say('On track', 'في المسار الصحيح') }, goLive: WADI, finished: false },
    { id: 'lab', name: 'Qamar lab results app', state: { stone: 'done', words: say('Finished', 'انتهى') }, goLive: LAB, finished: true },
  ];
}

function draftsOf(say: Say): Draft[] {
  const open = { onPress: () => undefined };
  return [
    { id: 'issue', kind: say('An issue', 'مشكلة'), words: 'The booking flow needs a further design round with the clinicians.', open },
    { id: 'need', kind: say('A dependency', 'اعتمادية'), words: 'The interface specification of the hospital information system.', open },
    { id: 'lesson', kind: say('A lesson', 'درس'), words: 'Solution design accepted was due on 7 March (Annex B, M2) and was not accepted by then.', open },
    { id: 'charter', kind: say('Charter', 'ميثاق المشروع'), words: say('3 points to answer', '3 ملاحظات بانتظار الرد'), open },
  ];
}

const refused = (say: Say) => frameWords(say('en', 'ar') as 'en' | 'ar').search.refused.person;

/** What the panel offers to ask: the project's own questions, or a page's. */
const asked = (say: Say, about: 'project' | 'risks' = 'project') => {
  const { contract, decisions, risks } = frameWords(say('en', 'ar') as 'en' | 'ar').deputy.questions;
  return about === 'risks' ? risks : [contract[0]!, decisions[0]!];
};

/** Words of the page behind, so that a bar is seen over something. */
function Behind({ is }: { is: InFrame }) {
  const say = useSay();
  useInFrame(is);
  return (
    <Brief
      name={say('Good morning, Layla', 'صباح الخير، Layla')}
      beside={say('Wednesday 10 March', 'الأربعاء 10 مارس')}
      top={
        <Words as="lead" heading={1}>
          {say('19 commitments wait on two late tasks', '19 التزامًا تنتظر مهمتين متأخرتين')}
        </Words>
      }
    >
      <Band>
        <View style={{ height: 320, justifyContent: 'center' }}>
          <Words record as="name">
            Write the solution design document
          </Words>
          <Words as="note" tone="lateInk">
            {say('24 days late', 'متأخرة 24 يومًا')}
          </Words>
        </View>
      </Band>
      <Band>
        <Words as="title" heading={2}>
          {say('Four questions for Salma', 'أربعة أسئلة لـ Salma')}
        </Words>
        <View style={{ height: 700 }} />
      </Band>
    </Brief>
  );
}

interface SetUp {
  facts: (say: Say) => FrameFacts;
  open?: Opened;
  kept?: KeptFold;
  is?: Partial<InFrame>;
  projects?: (say: Say) => { open: string | null; list: ProjectChoice[]; organisations?: { id: string; name: string }[]; only?: boolean };
  deputy?: (say: Say) => Partial<Parameters<typeof DeputyPanel>[0]>;
  search?: (say: Say) => Partial<SearchPanelProps>;
  invited?: boolean;
  /** What stands where Deputy's panel does, and the page behind it all. */
  panel?: ReactNode;
  behind?: ReactNode;
}

/** The whole frame, working by hand: every button opens what it opens in the app. */
function Whole({ facts, open = null, kept: first, is, projects, deputy, search, invited, panel, behind }: SetUp) {
  const say = useSay();
  const { layout, locale, appearance } = useLook();
  const [standing, setStanding] = useState<Standing>(() => opening({ over: null, deputy: false }, open, layout));
  const [kept, setKept] = useState<KeptFold | null>(first ?? null);
  const given = search?.(say) ?? {};
  const [words, setWords] = useState(given.words ?? '');
  const [where, setWhere] = useState<'here' | 'everywhere'>(given.where?.id ?? 'here');
  const onOpen = (what: Opened) => setStanding((now) => opening(now, what, layout));
  const close = () => onOpen(null);
  const { list, organisations = [], only = false, ...chosen } = projects?.(say) ?? { open: 'qamar', list: projectsOf(say) };
  const nothing = { onPress: () => undefined };
  const w = frameWords(locale).menu;
  return (
    <Frame
      facts={facts(say)}
      kept={kept}
      onKept={setKept}
      opened={standing.over ?? (standing.deputy ? 'deputy' : null)}
      beside={standing.deputy}
      onOpen={onOpen}
      projects={
        <ProjectMenu
          open={chosen.open}
          projects={list}
          onProject={() => undefined}
          organisations={organisations}
          onOrganisation={() => undefined}
          ways={{
            together: list.length > 1 && !only ? { ...nothing, words: say('All my projects', 'كل مشاريعي'), icon: StackIcon, chosen: chosen.open === null } : null,
            all: only ? null : { href: '/organisation/projects', words: w.all, icon: SquaresFourIcon },
            start: only ? null : { ...nothing, words: say('New project', 'مشروع جديد'), icon: PlusIcon },
            settings: only ? null : { href: '/settings/project', words: w.settings, icon: GearSixIcon },
            organisation: only ? null : { href: '/organisation', words: 'Sarab Systems', icon: BuildingsIcon },
            knowledge: layout === 'phone' && !only ? { href: '/knowledge', words: say('Knowledge', 'المعرفة'), icon: BookOpenTextIcon } : null,
          }}
          onClose={close}
        />
      }
      account={
        <AccountMenu
          me={LAYLA}
          address="layla@sarab.example"
          invitation={invited ? { href: '/invite/one', words: say('Join Bayan Hosting', 'الانضمام إلى Bayan Hosting'), icon: EnvelopeSimpleIcon } : null}
          appearance={appearance}
          onAppearance={() => undefined}
          language={locale}
          onLanguage={() => undefined}
          settings={{ href: '/settings', words: say('Settings', 'الإعدادات'), icon: GearSixIcon }}
          onSignOut={() => undefined}
          onClose={close}
        />
      }
      deputy={panel ?? (
        <DeputyPanel
          onClose={close}
          drafts={draftsOf(say)}
          questions={{ about: 'project', ask: asked(say) }}
          onAsk={(question) => {
            setWords(question);
            onOpen('search');
          }}
          did={<Log />}
          how={{ ...nothing, words: frameWords(locale).deputy.how }}
          {...deputy?.(say)}
        />
      )}
      search={<SearchPanel groups={[]} onAsk={() => undefined} {...given} onClose={close} words={words} onWords={setWords} where={{ ...given.where, id: where, onChange: setWhere }} />}
    >
      {behind ?? <Behind is={{ name: say('Today', 'اليوم'), ...is }} />}
    </Frame>
  );
}

function Log() {
  const say = useSay();
  const { locale, m } = useLook();
  const log = m.deputyLog;
  const open = { onPress: () => undefined };
  const by = (...said: string[]) => [interpolate(log.askedBy, { name: isolate('Salma Haddad') }), ...said].join(' · ');
  const opinion = (id: string, plan: 'charter' | 'scope' | 'risks', dropped = 0) => ({ id, words: m.planKinds[plan], note: keptOf(locale, 6, dropped), open });
  return (
    <DeputyDid
      demo
      days={[
        { day: say('Today', 'اليوم'), did: [{ id: 'question', words: log.tasks.answer_question, note: by(keptOf(locale, 1, 0)) }] },
        {
          day: say('17 February 2027', '17 فبراير 2027'),
          did: [
            { id: 'opinions', words: interpolate(log.several, { what: log.many.challenge_plan, count: formatNumber(locale, 3) }), note: by(), did: [opinion('charter', 'charter'), opinion('scope', 'scope', 1), opinion('risks', 'risks')] },
            { id: 'documents', words: log.tasks.read_documents, note: by(log.waiting, keptOf(locale, 40, 2)), open },
            { id: 'plan', words: log.tasks.draft_plan, note: by(log.outcomes.approved, keptOf(locale, 11, 0)), open },
          ],
        },
      ]}
      more={{ ...open, words: log.more }}
    />
  );
}

export const whole = (set: SetUp) => page(() => <Whole {...set} />);
export const manager = (more: (say: Say) => Partial<FrameFacts> = () => ({})) => (say: Say) => factsOf(say, MANAGER, more(say));

const everyProject = (say: Say): Partial<FrameFacts> => {
  const facts = factsOf(say, MANAGER);
  const [today, ...rest] = facts.spaces;
  const around: Around = { kind: 'projects', count: 3, open: 'Qamar patient portal' };
  return {
    around,
    spaces: [
      {
        ...today!,
        pages: [
          { id: 'qamar', words: 'Qamar patient portal', href: '/', record: true },
          { id: 'wadi', words: 'Wadi Ghaim refill app', href: '/', record: true },
          { id: 'long', words: say(LONG, LONG_AR), href: '/', record: true },
        ],
      },
      ...rest,
    ],
    needs: 7,
  };
};

/** Where a press leads is on the page's root, as after a link. */
const open = { onPress: () => went('pressed') };
const joined = (...parts: ReactNode[]) => parts.flatMap((part, i) => (i ? [' · ', part] : [part])).map((part, i) => <Words key={i}>{part}</Words>);
const needsAttention = (say: Say) => (
  <Words weight="600">
    {say('Needs attention', 'بحاجة إلى انتباه')}
  </Words>
);

const lately = (say: Say): FoundGroup[] => [
  {
    id: 'recent',
    title: frameWords(say('en', 'ar') as 'en' | 'ar').search.lately,
    found: [
      { id: 'r1', name: 'The production environment is late because hosting is not approved.', mark: { state: 'risk' }, note: joined(needsAttention(say), 'Yousef Karim', say('Risk R1', 'خطر R1')), open },
      {
        id: 't1',
        name: 'Write the solution design document',
        mark: { state: 'late' },
        note: joined(
          <Words weight="600" tone="lateInk">
            {say('24 days late', 'متأخرة 24 يومًا')}
          </Words>,
          'Yousef Karim',
          say('Task', 'مهمة'),
        ),
        open,
      },
      { id: 'd1', name: 'How do we run the client’s design review?', mark: { icon: ScalesIcon }, note: joined(say('To look back on today', 'للمراجعة اليوم'), say('Decision', 'قرار')), open },
    ],
  },
  {
    id: 'questions',
    title: frameWords(say('en', 'ar') as 'en' | 'ar').search.questions,
    found: [{ id: 'q1', name: say('When is go-live due?', 'ما موعد التشغيل في العقد؟'), mark: 'deputy', note: say('Asked today', 'سؤال اليوم'), open }],
  },
  {
    id: 'goTo',
    title: say('Go to', 'انتقال'),
    found: [
      { id: 'g1', name: say('Plan', 'الخطة'), mark: { icon: MapTrifoldIcon }, open },
      { id: 'g2', name: say('Run', 'التنفيذ'), mark: { icon: KanbanIcon }, open },
      { id: 'g3', name: say('Report', 'التقارير'), mark: { icon: PresentationChartIcon }, open },
      { id: 'g4', name: frameWords(say('en', 'ar') as 'en' | 'ar').search.everyPage, mark: { icon: ListBulletsIcon }, note: say('Knowledge, About the contract, Documents and 19 other pages', 'المعرفة وعن العقد والمستندات و19 صفحةً أخرى'), open },
    ],
  },
  {
    id: 'do',
    title: frameWords(say('en', 'ar') as 'en' | 'ar').search.do,
    found: [
      { id: 'a1', name: say('Add a risk', 'إضافة خطر'), mark: { icon: WarningIcon }, open },
      { id: 'a2', name: say('Add a question to decide', 'إضافة سؤال للبتّ فيه'), mark: { icon: ScalesIcon }, open },
      { id: 'a3', name: say('Add someone', 'إضافة شخص'), mark: { icon: UserPlusIcon }, open },
      { id: 'a4', name: say('Every action', 'كل الإجراءات'), mark: { icon: ListBulletsIcon }, note: say('Add task, Add milestone, Add a document and 8 other actions', 'إضافة مهمة وإضافة مَعلَم وإضافة مستند و8 إجراءات أخرى'), open },
    ],
  },
];

const hosting = (say: Say): FoundGroup[] => [
  {
    id: 'records',
    title: say('Records', 'السجلات'),
    found: [
      { id: 'r1', name: 'The production environment is late because hosting is not approved.', mark: { state: 'risk' }, note: joined(needsAttention(say), 'Yousef Karim', say('Risk R1', 'خطر R1')), open },
      { id: 'n1', name: 'The client’s written approval of the hosting company.', mark: { state: 'risk' }, note: joined(needsAttention(say), say('needed by 15 March', 'مطلوبة بحلول 15 مارس'), say('Dependency D1', 'اعتمادية D1')), open },
      { id: 'p1', name: 'Rami Aoun', mark: { person: RAMI }, note: say('Account manager, Bayan Hosting', `مدير الحساب، ${isolate('Bayan Hosting')}`), open },
      { id: 'c1', name: 'Bayan Hosting', mark: { icon: BuildingsIcon }, note: say('Company', 'شركة'), open },
      { id: 'l1', name: LONG_AR.replace('منصة', 'منصة hosting'), mark: { icon: BuildingsIcon }, note: say('Project', 'مشروع'), open },
    ],
  },
  {
    id: 'documents',
    title: frameWords(say('en', 'ar') as 'en' | 'ar').search.documents,
    found: [
      { id: 'x1', name: 'The production environment will be hosted by Bayan Hosting in its Riyadh data centre', quote: 'en', mark: { icon: FileTextIcon }, note: say('Annex B, B.4', 'الملحق B، البند B.4'), open },
      { id: 'x2', name: 'The Supplier may use a hosting subcontractor approved in writing by the Client.', quote: 'en', mark: { icon: FileTextIcon }, note: say('Clause 11.2', 'البند 11.2'), open },
    ],
    more: { ...open, words: say('3 more passages', '3 مقاطع أخرى') },
  },
];

const answered = (say: Say, judged: 'helped' | null, locale = say('en', 'ar') as 'en' | 'ar') => (
  <SearchAnswer
    language={locale}
    sentences={[
      { words: say('The approval came seven weeks after the request.', 'جاء الاعتماد بعد سبعة أسابيع من الطلب.'), answers: say('seven weeks', 'سبعة أسابيع'), rests: [1] },
      { words: say('The agreement allows ten working days for it.', 'وتمنح الاتفاقية عشرة أيام عمل لذلك.'), answers: say('ten working days', 'عشرة أيام عمل'), rests: [2] },
    ]}
    sources={[
      { quote: 'approved the hosting environment seven weeks after our request', ...askSource(locale, { kind: say('Lesson', 'درس'), name: 'Hosting approval took seven weeks', day: say('23 Nov', '23 نوفمبر'), project: 'Qamar lab results app', archived: null }), open },
      { quote: 'approve the hosting environment within ten working days', ...askSource(locale, { kind: say('Clause 4.1', 'البند 4.1'), name: 'Agreement', day: null, project: 'Qamar lab results app', archived: null }), open },
    ]}
    demo
    judged={judged}
    onJudge={() => undefined}
    onRemove={() => undefined}
  />
);

function Coming({ say }: { say: Say }) {
  const [came, setCame] = useState(false);
  useEffect(() => {
    const comes = () => setCame(true);
    window.addEventListener('answer', comes);
    return () => window.removeEventListener('answer', comes);
  }, []);
  return came ? answered(say, null) : reading(say);
}

const question = (say: Say) => say('How long did Qamar take to approve hosting?', 'كم استغرق اعتماد Qamar لبيئة الاستضافة؟');
const none = { sentences: [], sources: [], judged: null } as const;
const reading = (say: Say) => <SearchAnswer {...none} language="en" reading={say('Reading what was found…', 'جارٍ قراءة ما عُثر عليه…')} />;

export default {
  /** Today, open and folded; every space opens its own pages. */
  today: whole({ facts: manager() }),
  plan: whole({ facts: manager(() => ({ here: { space: 'plan', page: 'risks' } })), is: { back: { words: 'Plan', href: '/plan' } } }),
  /** The longest name of a page of Report in the sidebar, and it is the one that is open. */
  report: whole({ facts: manager(() => ({ here: { space: 'report', page: 'health' } })), is: { back: { words: 'Report', href: '/report' } } }),
  document: whole({ facts: manager(() => ({ here: { space: 'plan', page: 'contract', inside: true } })), is: { back: { words: 'Documents', href: '/plan/documents' }, quiet: true } }),
  folded: whole({ facts: manager(), kept: 'rail' }),
  /** The brief for a call: read beside someone, so no forecast and no project’s name. */
  shared: whole({ facts: manager(), kept: 'open', is: { shared: true, back: { words: 'Today', href: '/' } } }),
  knowledge: whole({ facts: manager(() => ({ here: { space: 'knowledge' } })) }),
  reading: whole({ facts: manager(() => ({ around: null, needs: 0, spaces: [], others: [], deputy: null })) }),

  /** Every project of the person’s, with the one that Plan, Run and Report still open. */
  every: whole({ facts: manager(everyProject) }),
  organisation: whole({
    facts: (say) =>
      factsOf(say, MANAGER, {
        around: { kind: 'organisation', name: 'Sarab Systems', count: 3 },
        spaces: [
          { id: 'projects', words: say('Projects', 'المشاريع'), href: '/organisation/projects', icon: SquaresFourIcon, pages: projectsOf(say).map((p) => ({ id: p.id, words: p.name, href: `/organisation/projects/${p.id}`, record: true })) },
          { id: 'organisation', words: say('Organisation', 'المؤسسة'), href: '/organisation', icon: BuildingsIcon, pages: [] },
        ],
        here: { space: 'projects' },
        needs: 0,
        deputy: null,
      }),
  }),
  long: whole({ facts: manager((say) => ({ around: { kind: 'project', name: say(LONG, LONG_AR), initials: 'NA', goLive: { ...QAMAR, due: { on: '2027-06-15', or: '2027-06-22' } } }, me: { ...LAYLA, name: say('Abdulrahman bin Abdulaziz Al-Mutairi', 'عبدالرحمن بن عبدالعزيز المطيري') }, needs: 12 })) }),
  /** A name of two lines, and the last of Plan’s seven pages: more than a low window's sidebar has room for. */
  'long-plan': whole({ facts: manager((say) => ({ around: { kind: 'project', name: say('Qamar patient portal, phase two of three', 'بوابة المرضى في مستشفى Qamar، المرحلة الثانية من ثلاث'), initials: 'QP', goLive: QAMAR }, here: { space: 'plan', page: 'risks' } })), is: { back: { words: 'Plan', href: '/plan' } } }),
  invited: whole({ facts: manager((say) => ({ invited: say('You have an invitation waiting', 'لديك دعوة بانتظارك') })), open: 'account', invited: true }),

  /** What each of the others sees. */
  team: whole({ facts: (say) => factsOf(say, TEAM, { me: { ...YOUSEF, side: 'you' }, here: { space: 'plan' }, needs: 2, deputy: { waiting: 1 } }) }),
  sponsor: whole({ facts: (say) => factsOf(say, SPONSOR, { me: { name: 'Omar Saleh', initials: 'OS', side: 'you' }, here: { space: 'plan' }, needs: 1, deputy: { waiting: 0 } }) }),
  client: whole({
    facts: (say) => {
      const base = factsOf(say, GUEST, { me: { name: 'Salma Rahman', initials: 'SR', side: 'you' }, here: { space: 'plan' }, needs: 4, deputy: null, others: [] });
      return { ...base, around: { kind: 'project', name: 'Qamar patient portal', initials: 'QP', goLive: { ...QAMAR, lands: { plan: null, pace: null } } } };
    },
    projects: (say) => ({ open: 'qamar', only: true, list: projectsOf(say).slice(0, 1).map((p) => ({ ...p, state: null, goLive: { ...QAMAR, lands: { plan: null, pace: null } } })) }),
  }),

  /** What the buttons open. */
  projects: whole({ facts: manager(), open: 'projects' }),
  'projects-many': whole({
    facts: manager(everyProject),
    open: 'projects',
    projects: (say) => ({
      open: null,
      list: [
        ...projectsOf(say),
        ...[say(LONG, LONG_AR), 'Hospital bed management', say('Pharmacy stock transfer', 'نقل مخزون الصيدليات'), 'Radiology archive', 'Home care visits', 'Vaccination register', 'Blood bank link'].map((name, i): ProjectChoice => ({ id: `p${i}`, name, state: { stone: 'done', words: say('On track', 'في المسار الصحيح') }, goLive: i % 3 === 2 ? null : { ...WADI, due: { on: `2027-0${8 + (i % 2)}-18` } }, finished: false })),
      ],
      organisations: [{ id: 'bayan', name: 'Bayan Hosting' }],
    }),
  }),
  account: whole({ facts: manager(), open: 'account' }),
  deputy: whole({ facts: manager(() => ({ here: { space: 'plan', page: 'risks' } })), open: 'deputy', deputy: (say) => ({ questions: { about: 'page', ask: asked(say, 'risks') } }) }),
  'deputy-many': whole({ facts: manager(() => ({ deputy: { waiting: 14 } })), open: 'deputy', deputy: (say) => ({ drafts: Array.from({ length: 14 }, (_, i) => ({ ...draftsOf(say)[i % 4]!, id: String(i) })), questions: { about: 'page', ask: asked(say, 'risks') } }) }),
  'deputy-clear': whole({ facts: manager(() => ({ deputy: { waiting: 0 } })), open: 'deputy', deputy: () => ({ drafts: [] }) }),
  'deputy-working': whole({ facts: manager(() => ({ deputy: { waiting: 1 } })), open: 'deputy', deputy: (say) => ({ drafts: draftsOf(say).slice(2).map((d, i) => (i ? { ...d, open: null } : d)) }) }),
  search: whole({ facts: manager(), open: 'search', search: (say) => ({ groups: lately(say) }) }),
  'search-name': whole({ facts: manager(), open: 'search', search: (say) => ({ words: 'hosting', groups: hosting(say) }) }),
  'search-question': whole({ facts: manager(), open: 'search', search: (say) => ({ words: question(say), groups: [] }) }),
  'search-reading': whole({ facts: manager(), open: 'search', search: (say) => ({ words: question(say), answer: reading(say) }) }),
  'search-answer': whole({ facts: manager(), open: 'search', search: (say) => ({ words: question(say), answer: answered(say, null), foot: say('2 sources you can read. Deputy can be wrong.', 'من مصدرين يمكنك قراءتهما. وقد يخطئ النائب.') }) }),
  /** The answer comes while the panel is open, once the page is told. */
  'search-comes': whole({ facts: manager(), open: 'search', search: (say) => ({ words: question(say), answer: <Coming say={say} />, foot: say('2 sources you can read. Deputy can be wrong.', 'من مصدرين يمكنك قراءتهما. وقد يخطئ النائب.') }) }),
  'search-judged': whole({ facts: manager(), open: 'search', search: (say) => ({ words: question(say), answer: answered(say, 'helped'), foot: say('2 sources you can read. Deputy can be wrong.', 'من مصدرين يمكنك قراءتهما. وقد يخطئ النائب.') }) }),
  'search-refused': whole({
    facts: manager(),
    open: 'search',
    search: (say) => ({
      words: say('Who on the team is the slowest?', 'من الأبطأ في الفريق؟'),
      answer: <SearchAnswer {...none} language="en" none={{ words: refused(say).words, why: refused(say).why, way: { ...open, words: say('Commitments late or at risk', 'التزامات فات موعدها أو معرّضة للخطر') } }} />,
      foot: say('Answers come from the project’s records only.', 'الإجابات من سجلات المشروع وحدها.'),
    }),
  }),
  'search-nothing': whole({
    facts: manager(),
    open: 'search',
    search: (say) => ({ words: 'telehealth', groups: [], status: { words: say('Nothing here mentions “telehealth”', 'لا نتائج عن «telehealth»'), ways: [{ ...open, words: say('Search all my projects', 'البحث في كل مشاريعي') }] } }),
  }),
  /** On a page about no project, the project that is open is named. */
  'search-outside': whole({
    facts: manager(),
    open: 'search',
    search: (say) => ({ words: 'hosting', groups: hosting(say), where: { id: 'everywhere', project: 'Qamar patient portal', onChange: open.onPress } }),
  }),
  /** Every project was searched, so it says where, with the way to what that search leaves out; and a search that couldn't be made, beside the pages it could still find. */
  'search-nothing-anywhere': whole({
    facts: manager(),
    open: 'search',
    search: (say) => ({
      words: 'telehealth',
      where: { id: 'everywhere', onChange: open.onPress },
      groups: [],
      status: { words: interpolate(frameWords(say('en', 'ar') as 'en' | 'ar').search.nowhere, { words: 'telehealth' }), ways: [{ ...open, words: frameWords(say('en', 'ar') as 'en' | 'ar').search.tasksHere }] },
    }),
  }),
  'search-failed': whole({
    facts: manager(),
    open: 'search',
    search: (say) => ({
      words: say('risks', 'المخاطر'),
      groups: [{ id: 'goTo', title: say('Go to', 'انتقال'), found: [{ id: 'risks', name: say('Risks', 'المخاطر'), note: say('Plan', 'الخطة'), mark: { icon: WarningIcon }, open }] }],
      status: { words: say('Search didn’t work', 'تعذّر البحث'), ways: [{ ...open, words: say('Try again', 'إعادة المحاولة') }] },
    }),
  }),
  /** One of the project's lists didn't come, so it says which part it didn't look through, beside what it found in the others. */
  'search-partly': whole({
    facts: manager(),
    open: 'search',
    search: (say) => ({
      words: 'hosting',
      groups: hosting(say),
      status: { words: say('Search didn’t reach the plans and the documents', 'تعذّر البحث في الخطط والمستندات'), ways: [{ ...open, words: say('Try again', 'إعادة المحاولة') }] },
    }),
  }),
} satisfies Stories;
