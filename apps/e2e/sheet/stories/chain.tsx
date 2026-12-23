import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import {
  Cascade,
  Chain,
  Countdown,
  DayRuler,
  HowFar,
  MovingWork,
  RatingSquare,
  TwoWaits,
  useCascadeList,
  useChainList,
  useMovingWorkList,
  Wait,
  type ChainProps,
  type DrawnList,
  type LateWork,
  type Moved,
  type Rating,
  type Reached,
  type Step,
  type Waiting,
} from '@/drawings';
import { Ground, Target, useLook, Words, type Day, type Person, type Span } from '@/kit';
import { Shelf, useSay, type Stories } from '../story';

/** The drawings of people and work, with the demo project's own records as they stand on Wednesday 10 March 2027. */

const TODAY: Day = '2027-03-10';
const nothing = () => undefined;
const to = { onPress: nothing };

const LAYLA: Person = { name: 'Layla Haddad', initials: 'LH', side: 'you' };
const YOUSEF: Person = { name: 'Yousef Karim', initials: 'YK', side: 'us' };
const DANA: Person = { name: 'Dana Yassin', initials: 'DY', side: 'us' };
const SAMI: Person = { name: 'Sami Odeh', initials: 'SO', side: 'us' };
const TARIQ: Person = { name: 'Tariq Habib', initials: 'TH', side: 'us' };
const LINA: Person = { name: 'Lina Farouk', initials: 'LF', side: 'us' };
const HANA: Person = { name: 'Hana Aziz', initials: 'HA', side: 'client' };
const SALMA: Person = { name: 'Salma Rahman', initials: 'SR', side: 'client' };
const RAMI: Person = { name: 'Rami Aoun', initials: 'RA', side: 'vendor' };

/** A drawing is given the width a page gives it: a brief's twelve columns at the most. */
function Sheet({ name, wide = 1176, children }: { name: string; wide?: number; children: ReactNode }) {
  return (
    <Shelf name={name}>
      <View style={{ maxWidth: wide, alignSelf: 'stretch' }}>{children}</View>
    </Shelf>
  );
}

/** The list a drawing opens, as rows on the page. On a page it stands in the panel, with a search where it is long. */
function Listed({ list: { title, note, groups } }: { list: DrawnList }) {
  const { c } = useLook();
  return (
    <View style={{ maxWidth: 380, gap: 16 }}>
      <View>
        <Words as="title" heading={2}>
          {title}
        </Words>
        {note ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
      {groups.map((group) => (
        <View key={group.id}>
          {group.title ? (
            <Words as="note" weight="600">
              {group.title} {group.counted ? null : group.items.length}
            </Words>
          ) : null}
          {group.items.map((item) => (
            <View key={item.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.hair }}>
              <View style={{ flex: 1 }}>
                <Words weight="500">{item.name}</Words>
                {typeof item.note === 'string' ? (
                  <Words as="note" tone="mute">
                    {item.note}
                  </Words>
                ) : (
                  item.note
                )}
              </View>
              {item.end}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const LATE: LateWork[] = [
  { id: 'document', who: YOUSEF, name: 'Write the solution design document', done: 0.6, due: '2027-02-14', open: to, alone: 2 },
  { id: 'prototype', who: DANA, name: 'UX design and clickable prototype', done: 0.5, due: '2027-02-10', open: to },
];
const THEN: Step[] = [
  { id: 'review', name: 'Client review of the design', who: SALMA, days: 10, due: '2027-02-28' },
  { id: 'accepted', name: 'Solution design accepted', who: LAYLA, due: '2027-03-07', contract: true, releases: 0.2 },
];
const CHAIN: ChainProps = { today: TODAY, late: LATE, then: THEN, waiting: 15, onList: nothing };
const GOOD: ChainProps = {
  ...CHAIN,
  today: '2027-02-28',
  late: [
    { ...LATE[0]!, doneOn: '2027-02-14' },
    { ...LATE[1]!, doneOn: '2027-02-10' },
  ],
  then: [
    { ...THEN[0]!, doneOn: '2027-02-28' },
    { ...THEN[1]!, doneOn: '2027-02-28' },
  ],
};
const many = (n: number): LateWork[] => Array.from({ length: n }, (_, i) => ({ ...LATE[i % 2]!, id: `late${i}`, ...(i > 1 ? { name: WAITS[i % WAITS.length]!.name } : {}) }));

const waits = (id: string, name: string, due: Day, ...who: Person[]): Waiting => ({ id, name, due, who, open: to });
const WAITS: Waiting[] = [
  waits('booking', 'Build appointment booking', '2027-04-11', TARIQ),
  waits('his', 'Integrate with the hospital information system', '2027-04-18', SAMI, YOUSEF),
  waits('results', 'Build test results and prescription renewals', '2027-04-25', TARIQ),
  waits('integration', 'Integration complete', '2027-04-30', YOUSEF),
  waits('production', 'Production environment ready', '2027-05-13', RAMI),
  waits('testing', 'System testing', '2027-06-06', LINA),
  waits('release', 'Release for user acceptance testing', '2027-06-15', YOUSEF),
  waits('materials', 'Prepare the training materials', '2027-07-04', DANA),
  waits('trainers', 'Train forty client staff as trainers', '2027-07-18', HANA),
  waits('uat', 'User acceptance testing', '2027-07-25', LINA),
  waits('uat-done', 'User acceptance testing complete', '2027-08-03', LINA),
  waits('migrate', 'Migrate data and rehearse go-live', '2027-08-22', TARIQ, YOUSEF),
  waits('live', 'Go-live', '2027-08-31', LAYLA),
  waits('hypercare', 'Hypercare support', '2027-09-19', YOUSEF, SAMI),
  waits('close', 'Hand over and close the project', '2027-09-26', LAYLA),
  { ...waits('environments', 'Set up development and test environments', '2027-02-21', TARIQ), on: 'document' },
  { ...waits('messaging', 'Build secure messaging', '2027-03-21', SAMI), on: 'document' },
];

/** The longest names a project like this has, in the page's other language or its own. */
function useLong(): LateWork[] {
  const say = useSay();
  return [
    { ...LATE[0]!, name: say('Integrate the hospital information system with the patient portal and test every message', 'إعداد وثيقة تصميم الحل التقني لبوابة المريض وربطها بنظام معلومات المستشفى'), who: { ...YOUSEF, name: say('Abdulrahman Al-Mutairi', 'عبد الرحمن المطيري') } },
    { ...LATE[1]!, name: say('تصميم رحلات المريض والنموذج التفاعلي', 'تصميم رحلات المريض والنموذج التفاعلي'), who: { ...DANA, name: say('دانة ياسين', 'دانة ياسين') } },
  ];
}

function Chains() {
  const say = useSay();
  return (
    <>
      <Sheet name={say('two late tasks and what stands behind them', 'مهمتان متأخرتان وما يقف خلفهما')}>
        <Chain {...CHAIN} />
      </Sheet>
      <Sheet name={say('finished early', 'أُنجز قبل موعده')}>
        <Chain {...GOOD} />
      </Sheet>
    </>
  );
}

function ChainMore() {
  const say = useSay();
  const long = useLong();
  return (
    <>
      <Sheet name={say('twelve late tasks', '12 مهمة متأخرة')}>
        <Chain {...CHAIN} late={many(12)} then={THEN.slice(0, 1)} waiting={60} />
      </Sheet>
      <Sheet name={say('one late task, and one person yet to be named', 'مهمة متأخرة واحدة بلا مسؤول عن الخطوة التالية')}>
        <Chain {...CHAIN} late={[{ ...LATE[1]!, alone: 1 }]} then={[{ ...THEN[0]!, who: null }, THEN[1]!]} waiting={1} />
      </Sheet>
      <Sheet name={say('long names', 'أسماء طويلة')}>
        <Chain {...CHAIN} late={long} then={[{ ...THEN[0]!, name: long[0]!.name }, THEN[1]!]} />
      </Sheet>
    </>
  );
}

function ChainLists() {
  const say = useSay();
  const list = useChainList({ today: TODAY, late: LATE, then: THEN, waits: WAITS });
  const good = useChainList({ today: GOOD.today, late: GOOD.late, then: GOOD.then, waits: WAITS.slice(0, 3) });
  return (
    <>
      <Shelf name={say('the chain as a list', 'السلسلة كقائمة')}>
        <Listed list={list} />
      </Shelf>
      <Shelf name={say('on a good day', 'في يوم جيد')}>
        <Listed list={good} />
      </Shelf>
    </>
  );
}

/* ---------------------------------------------------------------- the cascade */

const task = (id: string, name: string, planned: Span, lands: Span, tried?: Span, drives = false): Reached => ({ id, name, planned, lands, tried: tried ?? null, drives });
const REACHED: Reached[] = [
  task('review', 'Client review of the design', ['2027-02-15', '2027-02-28'], ['2027-03-22', '2027-04-04']),
  { id: 'accepted', name: 'Solution design accepted', planned: null, due: { on: '2027-03-07' }, lands: ['2027-04-04', '2027-04-04'], drives: true },
  task('booking', 'Build appointment booking', ['2027-03-01', '2027-04-11'], ['2027-04-05', '2027-05-16'], ['2027-03-10', '2027-04-20']),
  task('results', 'Build test results and prescription renewals', ['2027-03-15', '2027-04-25'], ['2027-04-19', '2027-05-30'], ['2027-03-24', '2027-05-04']),
  { id: 'release', name: 'Release for user acceptance testing', planned: null, due: { on: '2027-06-15', or: '2027-06-22' }, lands: ['2027-07-11', '2027-07-11'], tried: ['2027-06-15', '2027-06-15'], drives: true },
  { id: 'live', name: 'Go-live', planned: null, due: { on: '2027-08-31' }, lands: ['2027-09-26', '2027-09-26'], tried: ['2027-08-31', '2027-08-31'], drives: true },
];
const OVER: Span = ['2027-02-01', '2027-10-04'];

/** A small way to change a story's state, for looking at a movement. */
function Try({ on, onPress }: { on: boolean; onPress: () => void }) {
  const say = useSay();
  return (
    <Target to={{ onPress }} aria-pressed={on} style={{ minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' }}>
      <Words as="note" weight="600">
        {on ? say('Take the change back', 'التراجع عن التغيير') : say('Try the change', 'تجربة التغيير')}
      </Words>
    </Target>
  );
}

function Tried({ rows, start = false }: { rows: readonly Reached[]; start?: boolean }) {
  const [on, setOn] = useState(start);
  return (
    <>
      <Cascade today={TODAY} over={OVER} rows={rows} tried={on} onList={nothing} />
      <Try on={on} onPress={() => setOn(!on)} />
    </>
  );
}

/** A phone's page keeps the dates the contract sets, and leaves the tasks to the list. */
function useReached(): readonly Reached[] {
  const { layout } = useLook();
  return layout === 'phone' ? REACHED.filter((r) => r.due) : REACHED;
}

function Cascades() {
  const say = useSay();
  const rows = useReached();
  return (
    <>
      <Sheet name={say('the plan as it is', 'الخطة كما هي')}>
        <Tried rows={rows} />
      </Sheet>
      <Sheet name={say('with a change tried', 'مع تجربة تغيير')}>
        <Tried rows={rows} start />
      </Sheet>
    </>
  );
}

const later = (day: Day, by: number): Day => new Date(Date.parse(day) + by * 86_400_000).toISOString().slice(0, 10);
const thirty = Array.from({ length: 30 }, (_, i): Reached => {
  const from = later('2027-03-01', (i * 7) % 60);
  return { ...task(`t${i}`, WAITS[i % 12]!.name, [from, later(from, 20)], [later(from, 35), later(from, 55)], i % 3 ? [later(from, 20), later(from, 40)] : undefined, i % 4 === 0) };
});

function CascadeMore() {
  const say = useSay();
  const long = useLong();
  return (
    <>
      <Sheet name={say('thirty rows', '30 صفًا')}>
        <Tried rows={thirty} />
      </Sheet>
      <Sheet name={say('every row, and long names', 'كل الصفوف، وأسماء طويلة')}>
        <Tried rows={REACHED.map((r, i) => (i === 1 || i === 2 ? { ...r, name: long[i - 1]!.name } : r))} start />
      </Sheet>
    </>
  );
}

function CascadeLists() {
  const say = useSay();
  const who: Record<string, Person[]> = { review: [SALMA], accepted: [LAYLA], booking: [TARIQ], results: [TARIQ], release: [YOUSEF], live: [LAYLA] };
  const withWho = REACHED.map((r) => ({ ...r, who: who[r.id]!, open: to }));
  const groups = [
    { id: 'contract', title: say('In the contract', 'في العقد'), rows: withWho.filter((r) => r.due) },
    { id: 'work', title: say('Work', 'الأعمال'), rows: withWho.filter((r) => !r.due) },
  ];
  const now = useCascadeList({ today: TODAY, tried: false, groups });
  const tried = useCascadeList({ today: TODAY, tried: true, groups });
  return (
    <>
      <Shelf name={say('the plan as it is', 'الخطة كما هي')}>
        <Listed list={now} />
      </Shelf>
      <Shelf name={say('with a change tried', 'مع تجربة تغيير')}>
        <Listed list={tried} />
      </Shelf>
    </>
  );
}

/* ---------------------------------------------------------------- waits */

/** Where a source stands on a page there is the kit's own chip; here it is its words. */
function From({ children }: { children: string }) {
  const { c } = useLook();
  return (
    <Target to={to} style={{ borderBottomWidth: 1.5, borderBottomColor: c.control, borderStyle: 'dotted' }}>
      <Words as="small" tone="mute" piece>
        {children}
      </Words>
    </Target>
  );
}

function Waits() {
  const say = useSay();
  const { layout } = useLook();
  const inTime = {
    id: 'time',
    words: say('Approved by 15 March', 'إذا صدرت في موعدها'),
    idle: { over: ['2027-03-15', '2027-04-19'] as const, words: layout === 'phone' ? say('waits for the integration', 'بانتظار التكامل') : say('starts ten working days into the integration', 'تبدأ بعد عشرة أيام عمل من بدء التكامل') },
    work: { over: ['2027-04-19', '2027-05-30'] as const, days: 30 },
  };
  const again = {
    id: 'again',
    words: say('Takes seven weeks again', 'إذا استغرقت سبعة أسابيع مجددًا'),
    source: <From>Qamar lab results app</From>,
    wait: { over: ['2027-03-15', '2027-05-03'] as const, words: say('Seven weeks', 'سبعة أسابيع') },
    work: { over: ['2027-05-03', '2027-06-13'] as const, days: 30 },
  };
  const what = say('Production environment', 'بيئة الإنتاج');
  return (
    <>
      <Sheet name={say('what an answer does to a promised date', 'أثر الرد في موعد متفق عليه')}>
        <Wait today={TODAY} what={what} due="2027-05-13" clause={{ on: '2027-05-15', source: <From>{say('Annex B, B.5', 'الملحق B، البند B.5')}</From> }} rows={[inTime, again]} />
      </Sheet>
      <Sheet name={say('one answer, and the work is in time', 'رد واحد والعمل في موعده')}>
        <Wait today={TODAY} what={what} due="2027-06-15" rows={[inTime]} />
      </Sheet>
    </>
  );
}

function Spans() {
  const say = useSay();
  return (
    <>
      <Sheet name={say('two waits', 'مدّتا انتظار')} wide={552}>
        <Ground of="quiet" style={{ padding: 28, borderRadius: 24 }}>
          <TwoWaits
            items={[
              { id: 'left', days: 5, long: say('5 days', 'بقيت 5 أيام'), words: say('until it is needed, 15 March', 'على موعد الموافقة، 15 مارس'), source: <From>{say('Dependency D1', 'الاعتمادية D1')}</From> },
              { id: 'before', days: 49, past: true, long: say('Seven weeks', 'سبعة أسابيع'), words: say('is what it took last time', 'استغرقتها الموافقة في المرة السابقة'), source: <From>Qamar lab results app</From> },
            ]}
          />
        </Ground>
      </Sheet>
      <Sheet name={say('days to a date', 'أيام حتى موعد')}>
        <Countdown
          today="2027-04-18"
          until="2027-04-30"
          calendar={DAYS}
          notes={[
            { on: '2027-04-25', words: say('Integration complete in the Schedule', 'اكتمال التكامل في الجدول الزمني') },
            { on: '2027-04-30', words: say('Its date in the contract', 'موعده في العقد') },
          ]}
        />
      </Sheet>
      <Sheet name={say('how far from each of two dates', 'البعد عن كل من الموعدين')} wide={552}>
        <HowFar
          rows={[
            { id: 'clause', what: 'Release for user acceptance testing', due: '2027-06-15', source: <From>{say('Clause 4.3', 'البند 4.3')}</From>, lands: [{ on: '2027-07-11', words: PLAN(say) }] },
            { id: 'annex', what: 'Release for user acceptance testing', due: '2027-06-22', source: <From>{say('Annex B, B.2', 'الملحق B، البند B.2')}</From>, lands: [{ on: '2027-07-11', words: PLAN(say) }] },
          ]}
        />
      </Sheet>
      <Sheet name={say('go-live, and where a change puts it', 'التشغيل، وموعده مع التغيير')} wide={552}>
        <HowFar
          rows={[
            {
              id: 'live',
              what: 'Go-live',
              due: '2027-08-31',
              source: say('in the contract', 'في العقد'),
              goLive: true,
              lands: [
                { on: '2027-09-26', words: PLAN(say) },
                { on: '2027-10-03', words: say('with 16 to 20 May off', 'مع عطلة 16 إلى 20 مايو') },
              ],
            },
          ]}
        />
      </Sheet>
      <Sheet name={say('early', 'قبل موعده')} wide={552}>
        <HowFar rows={[{ id: 'live', what: 'Go-live', due: '2027-08-31', source: say('in the contract', 'في العقد'), goLive: true, lands: [{ on: '2027-08-22', words: PLAN(say) }] }]} />
      </Sheet>
    </>
  );
}
const PLAN = (say: ReturnType<typeof useSay>) => say('if the rest goes to plan', 'إن سار الباقي حسب الخطة');
/** The project's week: Sunday to Thursday. */
const DAYS = { isWorkday: (day: Day) => ![5, 6].includes(new Date(day).getUTCDay()) };

/* ---------------------------------------------------------------- work that moves */

const move = (id: string, name: string, planned: Span, moves: Span, ...who: Person[]) => ({ id, name, planned, moves, who, open: to });
const PAST = [
  move('prototype', 'UX design and clickable prototype', ['2027-01-21', '2027-02-10'], ['2027-03-10', '2027-03-21'], DANA),
  move('document', 'Write the solution design document', ['2027-01-25', '2027-02-14'], ['2027-03-10', '2027-03-17'], YOUSEF),
  move('environments', 'Set up development and test environments', ['2027-02-08', '2027-02-21'], ['2027-03-11', '2027-03-24'], TARIQ),
  move('review', 'Client review of the design', ['2027-02-15', '2027-02-28'], ['2027-03-22', '2027-04-04'], SALMA),
  move('messaging', 'Build secure messaging', ['2027-02-22', '2027-03-21'], ['2027-03-25', '2027-04-21'], SAMI),
  { ...move('accepted', 'Solution design accepted', ['2027-02-28', '2027-02-28'], ['2027-04-04', '2027-04-04'], LAYLA), milestone: true },
  move('booking', 'Build appointment booking', ['2027-03-01', '2027-04-11'], ['2027-04-05', '2027-05-16'], TARIQ),
  move('his', 'Integrate with the hospital information system', ['2027-03-01', '2027-04-25'], ['2027-04-05', '2027-05-30'], SAMI, YOUSEF),
];
const FOLLOWING = [
  move('results', 'Build test results and prescription renewals', ['2027-03-15', '2027-04-25'], ['2027-04-19', '2027-05-30'], TARIQ),
  { ...move('live', 'Go-live', ['2027-08-22', '2027-08-22'], ['2027-09-26', '2027-09-26'], LAYLA), milestone: true },
];
const GO_LIVE = { from: '2027-08-22', to: '2027-09-26', due: { on: '2027-08-31' } };

function Moves() {
  const say = useSay();
  const long = useLong();
  const many = Array.from({ length: 30 }, (_, i): Moved => {
    const from = later('2027-02-01', (i * 7) % 30);
    return { id: `m${i}`, name: i === 0 ? long[0]!.name : i === 4 ? long[1]!.name : WAITS[i % 12]!.name, planned: [from, later(from, 14)], moves: [later(TODAY, i), later(TODAY, i + 14)], drives: i % 4 === 0 };
  });
  return (
    <>
      <Sheet name={say('work planned before today', 'أعمال مخططة قبل اليوم')}>
        <MovingWork today={TODAY} rows={PAST} follow={16} goLive={GO_LIVE} onList={nothing} />
      </Sheet>
      <Sheet name={say('thirty tasks, and long names', '30 مهمة، وأسماء طويلة')}>
        <MovingWork today={TODAY} rows={many} follow={0} goLive={null} onList={nothing} />
      </Sheet>
    </>
  );
}

function MovesList() {
  const say = useSay();
  const list = useMovingWorkList({ today: TODAY, rows: PAST, following: FOLLOWING });
  return (
    <Shelf name={say('the work that moves as a list', 'الأعمال المنقولة كقائمة')}>
      <Listed list={list} />
    </Shelf>
  );
}

/* ---------------------------------------------------------------- giving a date and a rating */

function Ruler({ start, clears = false }: { start: Day | null; clears?: boolean }) {
  const say = useSay();
  const [day, setDay] = useState(start);
  return <DayRuler today={TODAY} value={day} onChange={setDay} onClear={clears ? () => setDay(null) : undefined} label={say('Review date', 'موعد المراجعة')} last="2028-03-09" calendar={DAYS} notes={[{ on: '2027-03-15', words: say('approval needed', 'الموافقة مطلوبة') }]} />;
}

function Rulers() {
  const say = useSay();
  return (
    <>
      <Sheet name={say('a date in hand', 'موعد مُحدّد')} wide={552}>
        <Ruler start="2027-04-14" clears />
      </Sheet>
      <Sheet name={say('no date yet', 'بلا موعد')} wide={552}>
        <Ruler start={null} />
      </Sheet>
      <Sheet name={say('as wide as a page', 'بعرض الصفحة')}>
        <Ruler start="2027-05-15" />
      </Sheet>
    </>
  );
}

function Rate({ start, read = false }: { start: Rating; read?: boolean }) {
  const [value, setValue] = useState(start);
  return <RatingSquare value={value} {...(read ? {} : { onChange: setValue })} />;
}

function Ratings() {
  const say = useSay();
  return (
    <>
      <Sheet name={say('possible and major', 'ممكن وكبير')}>
        <Rate start={{ likelihood: 3, impact: 4 }} />
      </Sheet>
      <Sheet name={say('below the line, at the end of both', 'دون الخط، عند طرفي المقياسين')}>
        <Rate start={{ likelihood: 1, impact: 5 }} />
      </Sheet>
      <Sheet name={say('to read', 'للاطلاع')}>
        <Rate start={{ likelihood: 5, impact: 4 }} read />
      </Sheet>
    </>
  );
}

export default {
  chain: Chains,
  'chain-more': ChainMore,
  'chain-list': ChainLists,
  cascade: Cascades,
  'cascade-more': CascadeMore,
  'cascade-list': CascadeLists,
  wait: Waits,
  spans: Spans,
  moves: Moves,
  'moves-list': MovesList,
  ruler: Rulers,
  rating: Ratings,
} satisfies Stories;
