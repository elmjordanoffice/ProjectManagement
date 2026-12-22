import { useState } from 'react';
import { View } from 'react-native';
import { SlipLine, type Landings, type Milestone, type SlipProps, type Tried } from '@/drawings';
import { Target, Words } from '@/kit';
import { Shelf, useSay, type Stories } from '../story';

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

function useChanges(): Record<'early' | 'holidays' | 'hosting', Tried> {
  const say = useSay();
  return {
    early: { id: 'early', words: say('Start the build while the design is reviewed', 'بدء البناء أثناء مراجعة التصميم'), lands: landing(DESIGN, ['2027-05-30', '2027-06-29'], ['2027-06-15', '2027-07-21'], ['2027-08-03', '2027-09-27'], ['2027-08-31', '2027-11-03'], '2027-05-30') },
    holidays: { id: 'holidays', words: say('Holidays from 16 to 20 May 2027', 'عطلة من 16 إلى 20 مايو 2027'), lands: landing(DESIGN, ['2027-06-06', '2027-07-06'], ['2027-07-18', '2027-09-01'], ['2027-09-05', '2027-11-08'], ['2027-10-03', '2027-12-15'], '2027-06-06') },
    hosting: { id: 'hosting', words: say('Hosting approved seven weeks late', 'اعتماد الاستضافة بعد موعده بسبعة أسابيع'), lands: { ...AS_IT_IS, hosting: { plan: '2027-06-13', pace: null } } },
  };
}

const portal: Omit<SlipProps, 'tried' | 'changes'> = { today: TODAY, start: START, milestones: PORTAL, lands: AS_IT_IS };

function Line() {
  return <SlipLine {...portal} />;
}

/** The same with a change to try, one press each. */
function Change({ first = null }: { first?: 'early' | 'holidays' | 'hosting' | null }) {
  const say = useSay();
  const changes = useChanges();
  const [tried, setTried] = useState(first);
  const each = [[null, say('The plan as it is', 'الخطة كما هي')], ...Object.values(changes).map(({ id, words }) => [id, words])] as const;
  return (
    <>
      <SlipLine {...portal} tried={tried ? changes[tried] : null} changes={Object.values(changes)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginTop: 24 }}>
        {each.map(([id, words]) => (
          <Target key={words} to={{ onPress: () => setTried(id as typeof tried) }} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Words as="note" weight={tried === id ? '600' : '400'}>{words!}</Words>
          </Target>
        ))}
      </View>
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
      <SlipLine
        today={TODAY}
        start={START}
        milestones={milestones}
        lands={Object.fromEntries(milestones.map(({ id, due }) => [id, { plan: plan === null ? null : shift(due.on, plan), pace: pace === null ? null : shift(due.on, pace) }]))}
      />
    </Shelf>
  ));
}

const stories: Stories = {
  line: () => <Line />,
  change: () => <Change />,
  early: () => <Change first="early" />,
  holidays: () => <Change first="holidays" />,
  cases: () => <Cases />,
};
export default stories;
