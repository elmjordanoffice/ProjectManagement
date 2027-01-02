import { useState } from 'react';
import {
  AnswerPills,
  CardStack,
  ChosenChip,
  CountList,
  CountStones,
  DayCards,
  Figure,
  FigureLine,
  FootLinks,
  Go,
  GroupHeading,
  LateRows,
  LeadFoot,
  LeadLine,
  MoveBars,
  PageHead,
  PinGrid,
  Second,
  SumBar,
  Third,
  Tile,
  TileActs,
  TilePage,
  useLook,
  useInFrame,
  WithDrawing,
  Words,
  type Did,
  type Person,
  type StackCard,
} from '@/kit';
import { useSay, type Stories } from '../story';
import { manager, whole } from './frame';

/** Today as a page of tiles, with the sample project's own figures on 10 March 2027, made of the kit's parts alone. */

const TODAY = '2027-03-10';
const YOUSEF: Person = { name: 'Yousef Karim', initials: 'YK', side: 'us' };
const DANA: Person = { name: 'Dana Yassin', initials: 'DY', side: 'us' };
const SALMA: Person = { name: 'Salma Rahman', initials: 'SR', side: 'client' };
const LAYLA: Person = { name: 'Layla Haddad', initials: 'LH', side: 'you' };

/** Where the first eight tasks stood, and where moving them puts them. */
const MOVES = [
  ['2027-01-21', '2027-02-10', '2027-03-10', '2027-03-21'],
  ['2027-01-25', '2027-02-14', '2027-03-10', '2027-03-17'],
  ['2027-02-08', '2027-02-21', '2027-03-11', '2027-03-24'],
  ['2027-02-15', '2027-02-28', '2027-03-22', '2027-04-04'],
  ['2027-02-22', '2027-03-21', '2027-03-25', '2027-04-21'],
  ['2027-02-28', '2027-02-28', '2027-04-04', '2027-04-04'],
  ['2027-03-01', '2027-04-11', '2027-04-05', '2027-05-16'],
  ['2027-03-01', '2027-04-25', '2027-04-05', '2027-05-30'],
].map(([a, b, c, d], i) => ({ id: String(i), was: [a!, b!] as const, now: [c!, d!] as const }));

const press = { onPress: () => undefined };

function Today({ long = false, done = false }: { long?: boolean; done?: boolean }) {
  const say = useSay();
  const { layout } = useLook();
  useInFrame({ name: say('Today', 'اليوم') });
  const yes = [
    { id: 'yes', words: say('Yes, we have it', 'نعم، تمّ ذلك') },
    { id: 'no', words: say('Not yet', 'ليس بعد') },
  ];
  const all: StackCard[] = [
    { id: 'bayan', words: 'Has the Client already approved Bayan Hosting in writing?', note: say('Needed by 15 March, in 5 days', 'مطلوب في 15 مارس، بعد 5 أيام'), answers: yes },
    {
      id: 'dates',
      words: say('Which of the two dates holds?', 'أي الموعدين هو المعتمد؟'),
      beside: say('15 or 22 June', '15 أو 22 يونيو'),
      answers: [
        { id: '15', words: say('15 June', '15 يونيو') },
        { id: '22', words: say('22 June', '22 يونيو') },
      ],
    },
    { id: 'annex', words: say('Where is Annex A?', 'أين الملحق أ؟'), answers: [{ id: 'have', words: say('We have it', 'لدينا') }, { id: 'ask', words: say('Still to come', 'لم يصل بعد') }] },
    { id: 'reviewers', words: say('Who reviews a delivery for the client?', 'من يراجع التسليم لدى العميل؟'), answers: [{ id: 'salma', words: 'Salma Rahman' }, { id: 'other', words: say('Someone else', 'شخص آخر') }] },
  ];
  const [cards, setCards] = useState(done ? [] : all);
  const [did, setDid] = useState<Did | null>(null);
  const longName = 'Write the solution design document for the appointments, referrals and laboratory results of all fourteen clinics';
  return (
    <TilePage
      head={
        <PageHead
          on={TODAY}
          title={done ? say('Nothing needs you today', 'لا شيء بحاجة إليك اليوم') : say('4 things need you', '4 أمور بحاجة إليك')}
          line={layout === 'phone' ? say('Wednesday, 10 March', 'الأربعاء 10 مارس') : say('Good evening, Layla. Wednesday, 10 March', 'مساء الخير. الأربعاء 10 مارس')}
          onAsk={() => undefined}
        />
      }
    >
      {done ? null : (
        <Tile tone="lead" size="lead">
          <LeadLine figure="19" words={say('commitments wait on two late tasks', 'التزامًا بانتظار مهمتين متأخرتين')} />
          <LateRows
            rows={[
              { id: 'document', who: YOUSEF, name: long ? longName : 'Write the solution design document', days: 24, late: say('24 days late', 'متأخرة 24 يومًا'), open: press },
              { id: 'prototype', who: DANA, name: 'UX design and clickable prototype', days: 28, late: say('28 days late', 'متأخرة 28 يومًا'), open: press },
            ]}
          />
          <LeadFoot behind={{ people: [SALMA, LAYLA], more: 17, words: say('Waiting on them: Salma’s review, your acceptance and 17 more.', 'بانتظارهما: مراجعة العميل، وقبولك، و17 التزامًا آخر.') }}>
            <Go arrow {...press}>
              {say('Ask both for a date', 'سؤالهما عن موعد الإنجاز')}
            </Go>
            <Second {...press}>{say('Open the tasks', 'فتح المهمتين')}</Second>
          </LeadFoot>
        </Tile>
      )}
      <Tile
        tone="client"
        size="beside"
        who={SALMA}
        name={done ? say('Questions for Salma', 'أسئلة للعميل') : say('Four questions for Salma', 'أربعة أسئلة للعميل')}
        under={say('Nothing recorded since 17 February', 'لا شيء مسجّل منذ 17 فبراير')}
        open={{ ...press, words: say('Brief for the call', 'إحاطة المكالمة') }}
      >
        <CardStack
          cards={cards}
          did={did}
          none={say('Every question has its answer.', 'لكل سؤال جوابه.')}
          onAnswer={(id, answer) => {
            const card = cards.find((one) => one.id === id)!;
            const words = card.answers.find((one) => one.id === answer)!.words;
            setCards(cards.filter((one) => one !== card));
            setDid({
              words: say(`Recorded: ${words}`, `سُجّل: ${words}`),
              undo: () => {
                setCards(cards);
                setDid(null);
              },
            });
          }}
        />
      </Tile>
      <Tile name={say('8 tasks are still planned before today', '8 مهام ما زالت مخططة قبل اليوم')} open={{ ...press, words: say('See all 24', 'عرض الـ24 كلها') }}>
        <WithDrawing drawing={<MoveBars today={TODAY} rows={MOVES} said={say('Eight tasks, each where it stood before today and where moving it puts it', 'ثماني مهام، كل منها حيث كانت قبل اليوم وحيث ينقلها النقل')} />}>
          <Words tone="mute">
            {say('Moving them, and what follows, takes go-live in the plan from 22 August to ', 'نقلها مع ما يليها ينقل التشغيل في الخطة من 22 أغسطس إلى ')}
            <Words tone="ink" weight="600" piece>
              {say('26 September', '26 سبتمبر')}
            </Words>
            .
          </Words>
        </WithDrawing>
        <TileActs>
          <Second {...press}>{say('Move 24 tasks', 'نقل 24 مهمة')}</Second>
          <Third {...press}>{say('Not this week', 'ليس هذا الأسبوع')}</Third>
        </TileActs>
      </Tile>
      <Tile name={say('How did this decision turn out?', 'كيف كانت نتيجة هذا القرار؟')}>
        <ChosenChip>One review workshop with the client</ChosenChip>
        <Words tone="mute" style={{ marginTop: 10 }}>
          {say('Decided on 24 February', 'تقرّر في 24 فبراير')}
        </Words>
        <AnswerPills
          onAnswer={() => undefined}
          answers={[
            { id: 'better', words: say('Better', 'أفضل') },
            { id: 'expected', words: say('As expected', 'كما كان متوقعًا') },
            { id: 'mixed', words: say('Mixed', 'متفاوتة') },
            { id: 'worse', words: say('Worse', 'أسوأ') },
          ]}
        />
      </Tile>
      <GroupHeading>{say('How the project stands', 'وضع المشروع')}</GroupHeading>
      <Tile size="third" name={say('Go-live', 'التشغيل')} open={{ ...press, words: say('Open the forecast', 'فتح التوقّع') }}>
        <FigureLine value="99" words={say('days late', 'يومًا من التأخير')} tone="late" note={say('at the pace so far', 'بالوتيرة الحالية')} />
        <PinGrid
          today={TODAY}
          late={['2027-08-31', '2027-12-08']}
          pins={[
            { id: 'contract', on: '2027-08-31', words: say('31 Aug, contract', '31 أغسطس، العقد') },
            { id: 'pace', on: '2027-12-08', words: say('8 Dec', '8 ديسمبر'), late: true },
          ]}
          said={say('Today is 10 March. The contract asks for go-live on 31 August; at the pace so far it lands on 8 December, 99 days late', 'اليوم 10 مارس. العقد يطلب التشغيل في 31 أغسطس؛ وبالوتيرة الحالية يكون في 8 ديسمبر، متأخرًا 99 يومًا')}
        />
      </Tile>
      <Tile size="third" name={say('Commitments', 'الالتزامات')} open={{ ...press, words: say('Open Commitments', 'فتح الالتزامات') }}>
        <FigureLine value="5" words={say('late', 'متأخرة')} tone="late" note={say('of 28 commitments', 'من 28 التزامًا')} />
        <CountStones
          parts={[
            { is: 'done', count: 4, words: say('4 done', '4 مكتملة') },
            { is: 'late', count: 5, words: say('5 late', '5 متأخرة') },
            { is: 'risk', count: 3, words: say('3 at risk', '3 معرّضة للخطر') },
            { is: 'due', count: 16, words: say('16 to come', '16 قادمة') },
          ]}
          said={say('28 commitments: 4 done, 5 late, 3 at risk, 16 to come', '28 التزامًا: 4 مكتملة، 5 متأخرة، 3 معرّضة للخطر، 16 قادمة')}
          none={say('No commitment is recorded yet.', 'لا التزام مسجّل بعد.')}
        />
      </Tile>
      <Tile size="third" name={say('Final cost', 'الكلفة النهائية')} open={{ ...press, words: say('Open Budget', 'فتح الميزانية') }}>
        <Figure size="sum" value="3,908,654" unit={say('SAR', 'ريالًا')} />
        <Words as="note" weight="600" tone="lateInk" style={{ marginTop: 6 }}>
          {say('308,654 over the budget', '308,654 فوق الميزانية')}
        </Words>
        <SumBar
          parts={[
            { id: 'spent', share: 406_500, is: 'done' },
            { id: 'left', share: 3_193_500, is: 'unused' },
            { id: 'over', share: 308_654, is: 'late' },
          ]}
          said={say('406,500 is spent of a budget of 3,600,000, and the forecast goes 308,654 over it', 'صُرف 406,500 من ميزانية قدرها 3,600,000، والتوقّع يتجاوزها بـ308,654')}
          start={
            <>
              <Words tone="ink" weight="600">
                406,500
              </Words>
              {say(' spent', ' المصروف')}
            </>
          }
          end={
            <>
              {say('Budget ', 'الميزانية ')}
              <Words tone="ink" weight="600">
                3,600,000
              </Words>
            </>
          }
        />
      </Tile>
      <Tile size="lead" name={say('Coming up', 'المواعيد القادمة')}>
        <DayCards
          none={say('Nothing in the next two weeks.', 'لا شيء في الأسبوعين القادمين.')}
          cards={[
            { id: 'second', on: '2027-03-15', tone: 'risk', name: 'Add a second developer for eight weeks', note: say('Omar decides', 'لدى الراعي، بانتظار القرار'), open: press },
            { id: 'messaging', on: '2027-03-21', tone: 'time', name: 'Build secure messaging', note: say('Sami Odeh, no check-in yet', 'Sami Odeh، لا متابعة بعد'), open: press },
            { id: 'interface', on: '2027-03-24', tone: 'risk', name: 'Ask Qamar for the interface specification', note: say('Omar decides', 'لدى الراعي، بانتظار القرار'), open: press },
          ]}
        />
      </Tile>
      <Tile size="beside" name={say('When you have time', 'حين يتسع الوقت')}>
        <CountList
          none={say('Nothing is left undone.', 'لا شيء ينتظر.')}
          rows={[
            { id: 'dates', count: 13, words: say('contract dates to set', 'موعدًا في العقد ينتظر التحديد'), open: press },
            { id: 'drafts', count: 44, words: say('drafts to confirm', 'مسودة للتأكيد'), open: press },
            { id: 'gaps', count: 13, words: say('gaps in the registers', 'فجوة في السجلات'), open: press },
          ]}
        />
      </Tile>
      <FootLinks
        ways={[
          { ...press, words: say('Private to you', 'خاص بك') },
          { ...press, words: say('What changed since you last looked', 'ما تغيّر منذ آخر زيارة') },
        ]}
      />
    </TilePage>
  );
}

const stories: Stories = {
  /** The proof: every tile of the drawn page. */
  page: whole({ facts: manager(), behind: <Today /> }),
  /** The longest name a tile's row has to hold. */
  long: whole({ facts: manager(), behind: <Today long /> }),
  /** A morning with nothing in the first group. */
  clear: whole({ facts: manager(() => ({ needs: 0 })), behind: <Today done /> }),
};

export default stories;
