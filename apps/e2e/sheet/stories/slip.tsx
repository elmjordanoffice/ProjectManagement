import { useState } from 'react';
import { View } from 'react-native';
import {
  Changes, GoLiveLine, GoLiveWords, Post, RoomLine, ShortSlip, SlipLine, useSlipList,
  type Change as Tries, type GoLiveProps, type Landings, type Lane, type Milestone, type SlipProps,
} from '@/drawings';
import { ListPanel, Words } from '@/kit';
import { Listed, Shelf, useSay, type Stories } from '../story';

/** The Qamar patient portal as the demo project has it, on 10 March 2027. The names are its records, so they stay as they were written. */
const TODAY = '2027-03-10';
const START = '2027-01-10';
const KICKOFF: Milestone = { id: 'kickoff', name: 'Project kick-off', due: { on: '2027-01-17' }, metOn: '2027-01-17' };
const DATES: readonly Milestone[] = [
  KICKOFF,
  { id: 'design', name: 'Solution design accepted', due: { on: '2027-03-07' } },
  { id: 'integration', name: 'Integration complete', due: { on: '2027-04-30' } },
  { id: 'release', name: 'Release for user acceptance testing', due: { on: '2027-06-15', or: '2027-06-22' } },
  { id: 'testing', name: 'User acceptance testing complete', due: { on: '2027-08-03' } },
  { id: 'live', name: 'Go-live', due: { on: '2027-08-31' } },
];
const HOSTING: Milestone = { id: 'hosting', name: 'Production environment ready', due: { on: '2027-05-13' }, apart: true };
const PORTAL = [...DATES, HOSTING];

type Pair = readonly [plan: string | null, pace: string | null];
const landing = (design: Pair, integration: Pair, release: Pair, testing: Pair, live: Pair, hosting: string): Landings =>
  Object.fromEntries(Object.entries({ design, integration, release, testing, live, hosting: [hosting, null] as Pair }).map(([id, [plan, pace]]) => [id, { plan, pace }]));
const DESIGN: Pair = ['2027-04-04', '2027-04-13'];
const AS_IT_IS = landing(DESIGN, ['2027-05-30', '2027-06-29'], ['2027-07-11', '2027-08-25'], ['2027-08-29', '2027-11-01'], ['2027-09-26', '2027-12-08'], '2027-05-30');

type Name = 'early' | 'holidays' | 'hosting' | 'after';
function useChanges(): Record<Name, Tries> {
  const say = useSay();
  const same = (hosting: string): Landings => ({ ...AS_IT_IS, hosting: { plan: hosting, pace: null } });
  return {
    early: { id: 'early', words: 'Start the build while the design is reviewed', lands: landing(DESIGN, ['2027-05-30', '2027-06-29'], ['2027-06-15', '2027-07-21'], ['2027-08-03', '2027-09-27'], ['2027-08-31', '2027-11-03'], '2027-05-30') },
    holidays: { id: 'holidays', words: 'Holidays from 16 to 20 May 2027', lands: landing(DESIGN, ['2027-06-06', '2027-07-06'], ['2027-07-18', '2027-09-01'], ['2027-09-05', '2027-11-08'], ['2027-10-03', '2027-12-15'], '2027-06-06') },
    hosting: { id: 'hosting', words: 'Hosting approved seven weeks late', lands: same('2027-06-13'), moves: { by: say('14 days later', 'أبعد بـ14 يومًا'), what: say('Production environment ready', 'جاهزية بيئة الإنتاج') } },
    after: { id: 'after', words: 'Move Build secure messaging to after go-live', lands: same('2027-05-30'), moves: { by: say('1 fewer', 'أقل بالتزام واحد'), what: say('lands after its due date', 'يتجاوز موعده') } },
  };
}

const portal: Omit<SlipProps, 'tried' | 'changes'> = { today: TODAY, start: START, milestones: PORTAL, lands: AS_IT_IS };

/** The line with its list, as a page has them. */
function Slip(line: SlipProps) {
  const [open, setOpen] = useState(false);
  const list = useSlipList(line);
  return (
    <>
      <SlipLine {...line} onList={() => setOpen(true)} />
      <ListPanel {...list} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The line, its short form, the row beside it on a phone, and the changes that bend them all. */
function Change({ first = null }: { first?: Name | null }) {
  const say = useSay();
  const changes = useChanges();
  const [chosen, setChosen] = useState<string | null>(first);
  const all = Object.values(changes);
  const line = { ...portal, changes: all, tried: all.find(({ id }) => id === chosen) ?? null };
  return (
    <>
      <Slip {...line} />
      <View style={{ height: 32 }} />
      <Shelf name={say('The row under it on a phone', 'الصف تحته في الهاتف')}>
        <RoomLine {...line} />
      </Shelf>
      <Shelf name={say('In short', 'مختصرًا')}>
        <ShortSlip {...line} />
      </Shelf>
      <Shelf name={say('Changes tried', 'تغييرات سبقت تجربتها')}>
        <Changes
          {...portal}
          changes={all}
          chosen={chosen}
          onChoose={setChosen}
          under={chosen === 'early' ? <Words as="note">{say('Go-live is back on the contract’s date if the rest goes to plan. 21 commitments still land after their due dates, not 24.', 'يرجع موعد التشغيل إلى موعده في العقد إذا سار باقي العمل وفق الخطة. ويبقى 21 التزامًا متأخرًا عن موعده بدلًا من 24.')}</Words> : null}
        />
      </Shelf>
    </>
  );
}

const shift = (on: string, days: number) => new Date(Date.parse(`${on}T00:00Z`) + days * 864e5).toISOString().slice(0, 10);
const met = (all: readonly Milestone[]) => all.map((one) => (one.id === 'design' ? { ...one, metOn: one.due.on } : one));

/** Go-live by itself, a few days or weeks from its date, and with no forecast yet. */
function Cases() {
  const say = useSay();
  const cases: readonly [string, number | null, number | null][] = [
    [say('Seven days early', 'أبكر بسبعة أيام'), -12, -7],
    [say('On its date', 'في موعده'), 0, 0],
    [say('Five days late', 'متأخر خمسة أيام'), 2, 5],
    [say('18 days late', 'متأخر 18 يومًا'), 9, 18],
    [say('No pace yet', 'لا وتيرة بعد'), 4, null],
    [say('No plan yet', 'لا خطة بعد'), null, null],
  ];
  const milestones = met(DATES);
  return cases.map(([name, plan, pace]) => (
    <Shelf key={name} name={name}>
      <Slip
        today={TODAY}
        start={START}
        milestones={milestones}
        lands={Object.fromEntries(milestones.map(({ id, due }) => [id, { plan: plan === null ? null : shift(due.on, plan), pace: pace === null ? null : shift(due.on, pace) }]))}
      />
    </Shelf>
  ));
}

/** Made-up dates, only to show what the drawing does with more of them than it can name. */
function Dates({ count, first, apart, late }: { count: number; first: string; apart: number; late: number }) {
  const say = useSay();
  const milestones: Milestone[] = [
    { id: 'start', name: say('Start', 'البداية'), due: { on: '2027-01-17' }, metOn: '2027-01-17' },
    ...Array.from({ length: count }, (_, i) => ({ id: `m${i}`, name: say(`Milestone ${i + 1}`, `المَعلَم ${i + 1}`), due: { on: shift(first, i * apart) } })),
  ];
  const lands = Object.fromEntries(milestones.slice(1).map(({ id, due }, i) => [id, { plan: shift(due.on, late), pace: shift(due.on, late + 2 + i * Math.min(6, apart)) }]));
  return <Slip today={TODAY} start={START} milestones={milestones} lands={lands} />;
}
const Many = () => <Dates count={12} first="2027-02-20" apart={17} late={24} />;
/** More dates missed than the drawing names, and more dates than any contract should have. */
function Crowd() {
  const say = useSay();
  return (
    <>
      <Shelf name={say('14 dates missed', '14 موعدًا فائتًا')}>
        <Dates count={16} first="2027-01-20" apart={3} late={60} />
      </Shelf>
      <Shelf name={say('200 dates', '200 موعد')}>
        <Dates count={200} first="2027-02-20" apart={2} late={24} />
      </Shelf>
    </>
  );
}

/** Go-live itself given twice, with long names in both languages. */
const LONG: readonly Milestone[] = [
  { id: 'design', name: 'Acceptance of the solution design by the Digital Health Directorate and the information security office', due: { on: '2027-03-28' } },
  { id: 'integration', name: 'اكتمال التكامل مع أنظمة الملف الصحي الموحد والمواعيد والمختبرات في جميع المستشفيات المشمولة بالعقد', due: { on: '2027-05-30' } },
  { id: 'live', name: 'Go-live', due: { on: '2027-08-31', or: '2027-09-14' } },
];
const Twice = () => (
  <Slip
    today={TODAY}
    start={START}
    milestones={LONG}
    lands={{ design: { plan: '2027-04-04', pace: '2027-04-13' }, integration: { plan: '2027-06-20', pace: '2027-07-06' }, live: { plan: '2027-09-14', pace: '2027-10-21' } }}
  />
);

/** The project once it is live, late or early. */
function Live() {
  const say = useSay();
  const cases: readonly [string, string, string][] = [
    [say('26 days late', 'متأخر 26 يومًا'), '2027-09-26', '2027-10-04'],
    [say('Nine days early', 'أبكر بتسعة أيام'), '2027-08-22', '2027-08-30'],
  ];
  return cases.map(([name, on, today]) => (
    <Shelf key={name} name={name}>
      <Slip {...portal} today={today} milestones={DATES.map((one, i) => ({ ...one, metOn: one.id === 'live' ? on : i ? shift(on, (i - DATES.length) * 32) : one.metOn }))} />
    </Shelf>
  ));
}

/** Three dates that have passed, with nothing accepted yet. */
const Missed = () => (
  <Slip
    {...portal}
    today="2027-05-04"
    milestones={DATES.filter(({ apart }) => !apart).map((one) => (one.id === 'integration' ? { ...one, due: { on: '2027-03-28' } } : one.id === 'release' ? { ...one, due: { on: '2027-04-21' } } : one))}
    lands={{ design: { plan: '2027-05-16', pace: '2027-05-20' }, integration: { plan: '2027-05-30', pace: '2027-06-14' }, release: { plan: '2027-07-11', pace: '2027-08-25' }, testing: { plan: '2027-08-29', pace: '2027-11-01' }, live: { plan: '2027-09-26', pace: '2027-12-08' } }}
  />
);

/** The project on its first day. */
const FIRST = { today: '2027-01-11', milestones: DATES.map((one) => ({ ...one, metOn: null })), lands: {} };

function GoLive() {
  const say = useSay();
  const at = { today: TODAY, start: START, due: { on: '2027-08-31' } };
  const states: readonly [string, GoLiveProps][] = [
    [say('As it is', 'كما هي'), { ...at, lands: AS_IT_IS.live! }],
    [say('Early', 'أبكر'), { ...at, lands: { plan: '2027-08-19', pace: '2027-08-24' } }],
    [say('On its date', 'في موعده'), { ...at, lands: { plan: '2027-08-31', pace: '2027-08-31' } }],
    [say('Two dates', 'موعدان'), { ...at, due: { on: '2027-08-31', or: '2027-09-14' }, lands: { plan: '2027-09-26', pace: '2027-12-08' } }],
    [say('The first day', 'اليوم الأول'), { ...at, today: FIRST.today, lands: { plan: null, pace: null } }],
    [say('Live', 'بعد التشغيل'), { ...at, today: '2027-10-04', lands: { plan: null, pace: null }, metOn: '2027-09-26' }],
    [say('No start date', 'بلا تاريخ بداية'), { ...at, start: null, lands: AS_IT_IS.live! }],
    [say('For who isn’t told it is live', 'لمن لا يُبلَّغ بالتشغيل'), { ...at, today: '2027-10-04', lands: null, untold: true }],
  ];
  return states.map(([name, props]) => (
    <Shelf key={name} name={name}>
      <View style={{ width: 196, gap: 12 }}>
        <GoLiveLine {...props} />
        <GoLiveWords {...props} />
      </View>
    </Shelf>
  ));
}

const money = (lands: Extract<Lane, { kind: 'money' }>['lands']): Lane => ({ kind: 'money', currency: 'SAR', digits: 2, budget: '360000000', spent: '40650000', spentTo: '2027-02-28', lands });
const work = (done: string): Lane => ({ kind: 'work', currency: 'SAR', digits: 2, whole: '360000000', done });
const time = (today: string, lands: Extract<Lane, { kind: 'time' }>['lands']): Lane => ({ kind: 'time', start: START, today, due: { on: '2027-08-31' }, lands });
const LANES = [time(TODAY, AS_IT_IS.live!), money({ plan: '363210000', pace: '390865385' }), work('37440000')];

function Posts() {
  const say = useSay();
  const shelves: readonly [string, readonly Lane[]][] = [
    [say('As it is', 'كما هي'), LANES],
    [say('A day on track', 'يوم على المسار'), [time(TODAY, { plan: '2027-08-22', pace: '2027-08-24' }), money({ plan: '359311000', pace: '354000000' }), work('41339000')]],
    [say('The first day', 'اليوم الأول'), [time(FIRST.today, { plan: null, pace: null })]],
  ];
  return shelves.map(([name, lanes]) => (
    <Shelf key={name} name={name}>
      <Post lanes={lanes} />
    </Shelf>
  ));
}

/** The bars set out from what was seen a month ago. */
const Seen = () => <Post lanes={LANES} before={[time('2027-02-10', { plan: '2027-09-05', pace: '2027-10-10' }), money({ plan: '360000000', pace: '366000000' }), work('18000000')]} />;

function Lists() {
  const say = useSay();
  const { early } = useChanges();
  return (
    <Listed
      lists={[
        [say('As it is', 'كما هي'), useSlipList(portal)],
        [say('With a change', 'مع تغيير'), useSlipList({ ...portal, tried: early })],
        [say('No pace yet', 'لا وتيرة بعد'), useSlipList({ ...portal, lands: Object.fromEntries(Object.entries(AS_IT_IS).map(([id, { plan }]) => [id, { plan, pace: null }])) })],
        [say('The first day', 'اليوم الأول'), useSlipList(FIRST)],
      ]}
    />
  );
}

const stories: Stories = {
  line: () => <Slip {...portal} />,
  change: () => <Change />,
  early: () => <Change first="early" />,
  holidays: () => <Change first="holidays" />,
  hosting: () => <Change first="hosting" />,
  cases: () => <Cases />,
  many: () => <Many />,
  crowd: () => <Crowd />,
  twice: () => <Twice />,
  live: () => <Live />,
  missed: () => <Missed />,
  first: () => <Slip {...portal} {...FIRST} />,
  golive: () => <GoLive />,
  post: () => <Posts />,
  seen: () => <Seen />,
  list: () => <Lists />,
};
export default stories;
