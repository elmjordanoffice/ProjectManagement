import { useState, type ReactNode } from 'react';
import { SlipLine, type Milestone } from '@/drawings';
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
  Loading,
  MoveBars,
  NotLoaded,
  PageHead,
  Panel,
  PinGrid,
  Second,
  SumBar,
  Third,
  Tile,
  TileActs,
  TilePage,
  TrackBars,
  WithDrawing,
  Words,
  type Did,
  type Person,
  type StackCard,
} from '@/kit';
import { outlineWords, type OutlineWords } from '@almodeer/i18n';
import { Drop, Empty, type EmptyProps } from '@/kit/parts';
import { useLook } from '@/kit/look';
import { page, useSay, type Stories } from '../story';

/** Each part of a page of tiles by itself: with the sample project's own figures, with more than it will ever hold, and with nothing in it. */

const TODAY = '2027-03-10';
const press = { onPress: () => undefined };
const YOUSEF: Person = { name: 'Yousef Karim', initials: 'YK', side: 'us' };
const DANA: Person = { name: 'Dana Yassin', initials: 'DY', side: 'us' };
const RAMI: Person = { name: 'Rami Aoun', initials: 'RA', side: 'vendor' };
const SALMA: Person = { name: 'Salma Rahman', initials: 'SR', side: 'client' };
const LAYLA: Person = { name: 'Layla Haddad', initials: 'LH', side: 'you' };
const LONG = 'Write the solution design document for the appointments, referrals and laboratory results of all fourteen clinics';
const LONG_AR = 'كتابة وثيقة تصميم الحل للمواعيد والإحالات ونتائج المختبر في العيادات الأربع عشرة كلها';

type Say = ReturnType<typeof useSay>;

/** A page of tiles under its name. */
function Sheet({ name, children }: { name: string; children: ReactNode }) {
  return <TilePage head={<PageHead title={name} />}>{children}</TilePage>;
}

function Heads() {
  const say = useSay();
  return (
    <TilePage
      head={
        <>
          <PageHead on={TODAY} title={say('4 things need you', '4 أمور بحاجة إليك')} line={say('Good evening, Layla. Wednesday, 10 March', 'مساء الخير. الأربعاء 10 مارس')} onAsk={() => undefined} />
          <PageHead title={say('Commitments', 'الالتزامات')} line={say('5 of 28 are late', '5 من 28 متأخرة')} onAsk={() => undefined} />
          <PageHead title={say('Nineteen commitments of this project wait on two tasks that are late', 'تسعة عشر التزامًا في هذا المشروع بانتظار مهمتين متأخرتين')} end={<Second {...press}>{say('Print', 'طباعة')}</Second>} />
        </>
      }
    >
      <Tile size="full" name={say('A tile the page’s own width', 'مربّع بعرض الصفحة')} open={{ ...press, words: say('Open it', 'فتحه') }}>
        <Words tone="mute">{say('One name, one number or one sentence, one drawing.', 'اسم واحد، ورقم واحد أو جملة واحدة، ورسم واحد.')}</Words>
      </Tile>
      <FootLinks ways={[{ ...press, words: say('Private to you', 'خاص بك') }, { ...press, words: say('What changed since you last looked', 'ما تغيّر منذ آخر زيارة') }]} />
    </TilePage>
  );
}

function Tones() {
  const say = useSay();
  const open = { ...press, words: say('Open it', 'فتحه') };
  const words = (en: string, ar: string) => <Words tone="mute">{say(en, ar)}</Words>;
  return (
    <Sheet name={say('Tiles and what their colours mean', 'المربّعات ومعاني ألوانها')}>
      <Tile size="third" name={say('Plain', 'بلا لون')} open={open}>
        {words('It says nothing by its colour.', 'لا يقول شيئًا بلونه.')}
      </Tile>
      <Tile size="third" tone="client" who={SALMA} name="Salma Rahman" under={say('The client’s', 'للعميل')} open={open}>
        {words('Their questions and their answers.', 'أسئلتهم وأجوبتهم.')}
      </Tile>
      <Tile size="third" tone="time" name={say('Time', 'الوقت')} open={open}>
        {words('A day that comes.', 'يوم قادم.')}
      </Tile>
      <Tile size="third" tone="risk" name={say('At risk', 'معرّضة للخطر')} open={open}>
        {words('Or waiting for a decision.', 'أو بانتظار قرار.')}
      </Tile>
      <Tile size="third" tone="agreed" name={say('Agreed', 'متفق عليه')} open={open}>
        {words('Chosen, accepted or paid.', 'مختار أو مقبول أو مدفوع.')}
      </Tile>
      <Tile size="third" tone="late" name={say('Late', 'متأخر')} open={open}>
        {words('Or over its budget.', 'أو فوق ميزانيته.')}
      </Tile>
      <GroupHeading>{say('Small ones, two to a row on a phone', 'مربّعات صغيرة، اثنان في كل صف على الهاتف')}</GroupHeading>
      {([['All', 'الكل', '28'], ['Late', 'متأخرة', '5'], ['At risk', 'معرّضة للخطر', '3'], ['Done', 'مكتملة', '4']] as const).map(([en, ar, count]) => (
        <Tile key={en} size="small" name={say(en, ar)}>
          <Figure value={count} />
        </Tile>
      ))}
      <Tile name={say(LONG, LONG_AR)} open={open}>
        {words('A long name keeps clear of the arrow.', 'الاسم الطويل يبتعد عن السهم.')}
      </Tile>
      <Tile name={say('Two halves of one row', 'نصفان في صف واحد')}>{words('They stand at one height.', 'لهما ارتفاع واحد.')}</Tile>
    </Sheet>
  );
}

function Leads() {
  const say = useSay();
  const late = (n: number) => say(`${n} days late`, `متأخرة ${n} يومًا`);
  return (
    <Sheet name={say('The lead tile', 'المربّع الأول')}>
      <Tile tone="lead" size="lead">
        <LeadLine figure="19" words={say('commitments wait on two late tasks', 'التزامًا بانتظار مهمتين متأخرتين')} />
        {/* The second name is in the language the page isn't in. */}
        <LateRows
          rows={[
            { id: 'long', who: YOUSEF, name: say(LONG, LONG_AR), days: 24, late: late(24), open: press },
            { id: 'many', who: { ...RAMI, name: say('رامي عون', 'Rami Aoun') }, name: say('More days than can be told apart', 'أيام أكثر من أن تُميَّز'), days: 128, late: late(128) },
          ]}
        />
        <LeadFoot behind={{ people: [SALMA, LAYLA], more: 17, words: say('Waiting on them: Salma’s review, your acceptance and 17 more.', 'بانتظارهما: مراجعة العميل، وقبولك، و17 التزامًا آخر.') }}>
          <Go arrow {...press}>
            {say('Ask both for a date', 'سؤالهما عن موعد الإنجاز')}
          </Go>
          <Second {...press}>{say('Open the tasks', 'فتح المهمتين')}</Second>
        </LeadFoot>
      </Tile>
      <Tile size="beside" name={say('One that is only a day late', 'مهمة متأخرة يومًا واحدًا')}>
        <Words tone="mute">{say('The tile beside the lead one is as tall as it is.', 'المربّع المجاور بطول المربّع الأول.')}</Words>
      </Tile>
      <Tile tone="lead" size="full">
        <LeadLine words={say('Nothing is late, and nobody waits for you', 'لا شيء متأخر، ولا أحد ينتظرك')} />
        <LeadFoot>
          <Go arrow {...press} waiting>
            {say('Write the weekly report', 'كتابة التقرير الأسبوعي')}
          </Go>
          <Second {...press}>{say('Look at next week', 'عرض الأسبوع القادم')}</Second>
        </LeadFoot>
      </Tile>
      <Tile tone="lead" size="full">
        <LeadLine figure="1" words={say('task is a day late', 'مهمة متأخرة يومًا')} />
        <LateRows rows={[{ id: 'one', who: DANA, name: 'UX design and clickable prototype', days: 1, late: say('1 day late', 'متأخرة يومًا') }]} />
        <LeadFoot behind={{ people: [SALMA], words: say('Waiting on it: Salma’s review.', 'بانتظارها: مراجعة العميل.') }}>
          <Go arrow notYet={say('Dana was asked today', 'سُئلت Dana اليوم')} {...press}>
            {say('Ask for a date', 'السؤال عن موعد الإنجاز')}
          </Go>
        </LeadFoot>
      </Tile>
    </Sheet>
  );
}

function questions(say: Say): StackCard[] {
  const yes = [
    { id: 'yes', words: say('Yes, we have it', 'نعم، تمّ ذلك') },
    { id: 'no', words: say('Not yet', 'ليس بعد') },
  ];
  return [
    { id: 'bayan', words: 'Has the Client already approved Bayan Hosting in writing?', note: say('Needed by 15 March, in 5 days', 'مطلوب في 15 مارس، بعد 5 أيام'), answers: yes },
    { id: 'dates', words: say('Which of the two dates holds?', 'أي الموعدين هو المعتمد؟'), beside: say('15 or 22 June', '15 أو 22 يونيو'), answers: [{ id: '15', words: say('15 June', '15 يونيو') }, { id: '22', words: say('22 June', '22 يونيو') }] },
    { id: 'annex', words: say('Where is Annex A?', 'أين الملحق أ؟'), answers: yes },
    { id: 'reviewers', words: say('Who reviews a delivery for the client?', 'من يراجع التسليم لدى العميل؟'), answers: [{ id: 'salma', words: 'Salma Rahman' }, { id: 'other', words: say('Someone else', 'شخص آخر') }] },
  ];
}

function Stack({ of }: { of: StackCard[] }) {
  const say = useSay();
  const [cards, setCards] = useState(of);
  const [did, setDid] = useState<Did | null>(null);
  return (
    <CardStack
      cards={cards}
      did={did}
      none={say('Every question has its answer.', 'لكل سؤال جوابه.')}
      onAnswer={(id, answer) => {
        const words = cards.find((one) => one.id === id)!.answers.find((one) => one.id === answer)!.words;
        setCards(cards.filter((one) => one.id !== id));
        setDid({ words: say(`Recorded: ${words}`, `سُجّل: ${words}`), undo: () => (setCards(cards), setDid(null)) });
      }}
    />
  );
}

function Stacks() {
  const say = useSay();
  const all = questions(say);
  const long: StackCard[] = [
    { id: 'long', words: say('Has the client’s security office accepted that the results of all fourteen clinics are kept with Bayan Hosting?', 'هل قبل مكتب أمن المعلومات لدى العميل أن تُحفظ نتائج العيادات الأربع عشرة كلها لدى Bayan Hosting؟'), note: say('Needed by 15 March, in 5 days', 'مطلوب في 15 مارس، بعد 5 أيام'), answers: [{ id: 'yes', words: say('Yes, and we have their letter', 'نعم، ولدينا خطابهم') }, { id: 'no', words: say('They have not answered us yet', 'لم يصلنا ردهم بعد') }] },
    { id: 'behind', words: say('Which of the two dates of the acceptance test holds for the clinics?', 'أي موعدي اختبار القبول هو المعتمد للعيادات؟'), beside: say('15 or 22 June', '15 أو 22 يونيو'), answers: all[1]!.answers },
  ];
  return (
    <Sheet name={say('A stack, answered at its front', 'رزمة تُجاب من أمامها')}>
      <Tile tone="client" who={SALMA} name={say('Four questions for Salma', 'أربعة أسئلة للعميل')} under={say('Nothing recorded since 17 February', 'لا شيء مسجّل منذ 17 فبراير')} open={{ ...press, words: say('Brief for the call', 'إحاطة المكالمة') }}>
        <Stack of={all} />
      </Tile>
      <Tile tone="client" name={say('Two long ones', 'سؤالان طويلان')}>
        <Stack of={long} />
      </Tile>
      <Tile tone="risk" name={say('One to decide', 'قرار واحد')}>
        <Stack of={all.slice(0, 1)} />
      </Tile>
      <Tile tone="client" name={say('None left', 'لا شيء باقٍ')}>
        <Stack of={[]} />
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
    </Sheet>
  );
}

function Counts() {
  const say = useSay();
  const none = say('No commitment is recorded yet.', 'لا التزام مسجّل بعد.');
  const key = { done: say('done', 'مكتملة'), late: say('late', 'متأخرة'), risk: say('at risk', 'معرّضة للخطر') };
  const stones = (done: number, late: number, risk: number, due: number) => (
    <CountStones
      parts={[
        { is: 'done', count: done, words: `${done} ${key.done}` },
        { is: 'late', count: late, words: `${late} ${key.late}` },
        { is: 'risk', count: risk, words: `${risk} ${key.risk}` },
        { is: 'due', count: due, words: say(`${due} to come`, `${due} قادمة`) },
      ]}
      said={say(`${done + late + risk + due} commitments: ${done} done, ${late} late, ${risk} at risk, ${due} to come`, `${done + late + risk + due} التزامًا: ${done} مكتملة، ${late} متأخرة، ${risk} معرّضة للخطر، ${due} قادمة`)}
      none={none}
    />
  );
  return (
    <Sheet name={say('Counts and sums', 'الأعداد والمبالغ')}>
      <Tile size="third" name={say('Commitments', 'الالتزامات')} open={{ ...press, words: say('Open Commitments', 'فتح الالتزامات') }}>
        <FigureLine value="5" words={say('late', 'متأخرة')} tone="late" note={say('of 28 commitments', 'من 28 التزامًا')} />
        {stones(4, 5, 3, 16)}
      </Tile>
      <Tile size="third" name={say('More than four rows', 'أكثر من أربعة صفوف')}>
        {stones(12, 24, 7, 32)}
      </Tile>
      <Tile size="third" name={say('More than can be counted', 'أكثر من أن يُعدّ')}>
        {stones(310, 41, 12, 841)}
      </Tile>
      <Tile size="third" name={say('Before the first one', 'قبل أول التزام')}>
        {stones(0, 0, 0, 0)}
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
          start={say('406,500 spent', '406,500 المصروف')}
          end={say('Budget 3,600,000', 'الميزانية 3,600,000')}
        />
      </Tile>
      <Tile size="third" name={say('Nothing spent yet', 'لم يُصرف شيء بعد')}>
        <Figure size="sum" value="0" unit={say('SAR', 'ريال')} />
        <SumBar parts={[]} said={say('Nothing is spent, and no budget is set', 'لم يُصرف شيء، ولا ميزانية محددة')} />
      </Tile>
      <Tile name={say('By line of the budget', 'بحسب بنود الميزانية')}>
        <TrackBars
          none={say('No line has a sum yet.', 'لا مبلغ في أي بند بعد.')}
          rows={[
            { id: 'startup', name: 'Start-up', amount: say('118,500 of 120,000', '118,500 من 120,000'), share: 118_500 / 120_000, is: 'risk' },
            { id: 'design', name: 'Design', amount: say('288,000 of 480,000', '288,000 من 480,000'), share: 288_000 / 480_000 },
            { id: 'hosting', name: 'Hosting (Bayan Hosting)', amount: say('0 of 420,000', '0 من 420,000'), share: 0 },
            { id: 'all', name: say('What the whole project comes to, at the pace so far', 'ما يبلغه المشروع كله بالوتيرة الحالية'), amount: say('3,908,654 of 3,600,000', '3,908,654 من 3,600,000'), share: 3_908_654 / 3_600_000, is: 'late' },
          ]}
        />
      </Tile>
      <Tile name={say('No lines', 'بلا بنود')}>
        <TrackBars rows={[]} none={say('No line has a sum yet.', 'لا مبلغ في أي بند بعد.')} />
      </Tile>
    </Sheet>
  );
}

function Times() {
  const say = useSay();
  const contract = { id: 'contract', on: '2027-08-31', words: say('31 Aug, contract', '31 أغسطس، العقد') };
  const said = say('Today is 10 March. The contract asks for go-live on 31 August', 'اليوم 10 مارس. العقد يطلب التشغيل في 31 أغسطس');
  return (
    <Sheet name={say('Days', 'الأيام')}>
      <Tile size="third" name={say('Go-live, late', 'التشغيل، متأخر')} open={{ ...press, words: say('Open the forecast', 'فتح التوقّع') }}>
        <FigureLine value="99" words={say('days late', 'يومًا من التأخير')} tone="late" note={say('at the pace so far', 'بالوتيرة الحالية')} />
        <PinGrid today={TODAY} late={['2027-08-31', '2027-12-08']} pins={[contract, { id: 'pace', on: '2027-12-08', words: say('8 Dec', '8 ديسمبر'), late: true }]} said={said} />
      </Tile>
      <Tile size="third" name={say('Go-live, in time', 'التشغيل، في موعده')}>
        <FigureLine value="0" words={say('days late', 'أيام من التأخير')} />
        <PinGrid today={TODAY} pins={[contract]} said={said} />
      </Tile>
      <Tile size="third" name={say('No date yet', 'لا موعد بعد')}>
        <Words tone="mute">{say('The contract names no day.', 'لا يذكر العقد يومًا.')}</Words>
        <PinGrid today={TODAY} pins={[]} said={say('Today is 10 March', 'اليوم 10 مارس')} />
      </Tile>
      <Tile size="full" name={say('Two days that stand close', 'يومان متقاربان')}>
        <PinGrid today={TODAY} late={['2027-08-31', '2027-09-04']} pins={[contract, { id: 'pace', on: '2027-09-04', words: say('4 Sep', '4 سبتمبر'), late: true }]} said={said} />
      </Tile>
      <Tile name={say('8 tasks are still planned before today', '8 مهام ما زالت مخططة قبل اليوم')} open={{ ...press, words: say('See all 24', 'عرض الـ24 كلها') }}>
        <WithDrawing
          drawing={
            <MoveBars
              today={TODAY}
              rows={[
                { id: 'a', was: ['2027-01-21', '2027-02-10'], now: ['2027-03-10', '2027-03-21'] },
                { id: 'b', was: ['2027-01-25', '2027-02-14'], now: ['2027-03-10', '2027-03-17'] },
                { id: 'c', was: ['2027-02-28', '2027-02-28'], now: ['2027-04-04', '2027-04-04'] },
              ]}
              said={say('Three tasks, before and after they are moved', 'ثلاث مهام، قبل نقلها وبعده')}
            />
          }
        >
          <Words tone="mute">{say('Moving them, and what follows, takes go-live in the plan from 22 August to 26 September.', 'نقلها مع ما يليها ينقل التشغيل في الخطة من 22 أغسطس إلى 26 سبتمبر.')}</Words>
        </WithDrawing>
        <TileActs>
          <Second {...press}>{say('Move 24 tasks', 'نقل 24 مهمة')}</Second>
          <Third {...press}>{say('Not this week', 'ليس هذا الأسبوع')}</Third>
        </TileActs>
      </Tile>
      <Tile name={say('Nothing to move', 'لا شيء للنقل')}>
        <Words tone="mute">{say('Every task stands on a day that comes.', 'كل المهام على أيام قادمة.')}</Words>
      </Tile>
      <Tile size="lead" name={say('Coming up', 'المواعيد القادمة')}>
        <DayCards
          none={say('Nothing in the next two weeks.', 'لا شيء في الأسبوعين القادمين.')}
          cards={[
            { id: 'risk', on: '2027-03-15', tone: 'risk', name: 'Add a second developer for eight weeks', note: say('Omar decides', 'لدى الراعي، بانتظار القرار'), open: press },
            { id: 'time', on: '2027-03-21', tone: 'time', name: say(LONG, LONG_AR), note: say('Sami Odeh, no check-in yet', 'Sami Odeh، لا متابعة بعد'), open: press },
            { id: 'late', on: '2027-03-01', tone: 'late', name: 'Ask Qamar for the interface specification', note: say('9 days late', 'متأخرة 9 أيام') },
          ]}
        />
      </Tile>
      <Tile size="beside" name={say('Coming up', 'المواعيد القادمة')}>
        <DayCards none={say('Nothing in the next two weeks.', 'لا شيء في الأسبوعين القادمين.')} cards={[]} />
      </Tile>
      <Tile size="lead" name={say('When you have time', 'حين يتسع الوقت')}>
        <CountList
          none={say('Nothing is left undone.', 'لا شيء ينتظر.')}
          rows={[
            { id: 'dates', count: 13, words: say('contract dates to set', 'موعدًا في العقد ينتظر التحديد'), open: press },
            { id: 'drafts', count: 1204, words: say('of anything, a number of four digits', 'من أي شيء، رقم من أربع خانات'), open: press },
            { id: 'gaps', count: 3, words: say('gaps in the registers, in the risks, the decisions and what was agreed with the client', 'فجوات في السجلات، في المخاطر والقرارات وما اتُّفق عليه مع العميل'), open: press },
          ]}
        />
      </Tile>
      <Tile size="beside" name={say('When you have time', 'حين يتسع الوقت')}>
        <CountList none={say('Nothing is left undone.', 'لا شيء ينتظر.')} rows={[]} />
      </Tile>
    </Sheet>
  );
}

const DATES: readonly Milestone[] = [
  { id: 'design', name: 'Solution design accepted', due: { on: '2027-03-07' } },
  { id: 'integration', name: 'Integration complete', due: { on: '2027-04-30' } },
  { id: 'live', name: 'Go-live', due: { on: '2027-08-31' } },
];
const LANDS = {
  design: { plan: '2027-04-04', pace: '2027-04-13' },
  integration: { plan: '2027-05-30', pace: '2027-06-29' },
  live: { plan: '2027-09-26', pace: '2027-12-08' },
};

/** What was made for any page, in tiles: a drawing, and what stands there while the page's facts are on their way or don't come. */
function Others() {
  const say = useSay();
  const slip = <SlipLine today={TODAY} start="2027-01-10" milestones={DATES} lands={LANDS} onList={press.onPress} />;
  return (
    <Sheet name={say('Parts of other pages, in tiles', 'أجزاء من صفحات أخرى داخل المربّعات')}>
      <Tile size="full" name={say('The contract’s dates', 'مواعيد العقد')}>
        {slip}
      </Tile>
      <Tile tone="risk" name={say('In half a page', 'في نصف صفحة')}>
        {slip}
      </Tile>
      <Tile name={say('On its way', 'في الطريق')}>
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />
      </Tile>
      <Tile size="full" name={say('Commitments', 'الالتزامات')}>
        <NotLoaded error={new Error('refused')} onRetry={press.onPress} />
      </Tile>
    </Sheet>
  );
}

/** What opens from a tile stands on glass, in the letters and the buttons of every other page. */
function Over() {
  const say = useSay();
  return (
    <Sheet name={say('Opened from the lead tile', 'فُتح من المربّع الأول')}>
      <Tile tone="lead" size="full">
        <LeadLine figure="19" words={say('commitments wait on two late tasks', 'التزامًا بانتظار مهمتين متأخرتين')} />
        <Panel
          open
          onClose={press.onPress}
          title={say('Ask both for a date', 'سؤالهما عن موعد الإنجاز')}
          foot={
            <Go wide {...press}>
              {say('Send to both', 'الإرسال إليهما')}
            </Go>
          }
        >
          <Words as="name">Yousef Karim</Words>
          <Words tone="lateInk">{say('24 days late', 'متأخرة 24 يومًا')}</Words>
          <Second {...press}>{say('Change the words', 'تعديل الكلمات')}</Second>
        </Panel>
      </Tile>
    </Sheet>
  );
}

/** Words that open a menu: a short one, and names as long as they may be, in either language and with both in one. */
function Drops() {
  const say = useSay();
  const names = [say('A longer review', 'مراجعة أطول'), LONG.slice(0, 80), LONG_AR.slice(0, 80), say('Assumption wrong: The client names its sponsor and single point of contact', 'افتراض خاطئ: The client names its sponsor and single point of contact on time')];
  return (
    <Sheet name={say('Menus', 'القوائم')}>
      <Tile>
        {names.map((name) => (
          <Drop key={name} record label={say('Changes', 'التغييرات')} opens={{ menu: true, open: false }} {...press}>
            {name}
          </Drop>
        ))}
      </Tile>
    </Sheet>
  );
}

/** Pages that have nothing yet, one over the other: each with the drawing of what will stand there. */
function Outlines({ of }: { of: (say: Say, names: OutlineWords) => readonly (EmptyProps & { name: string })[] }) {
  const say = useSay();
  const { locale } = useLook();
  return (
    <Sheet name={say('Pages with nothing in them yet', 'صفحات بلا محتوى بعد')}>
      {of(say, outlineWords(locale)).map(({ name, ...empty }) => (
        <Tile key={name} size="full">
          <Empty {...empty} />
        </Tile>
      ))}
    </Sheet>
  );
}

const begin = (say: Say) => (
  <Go arrow {...press}>
    {say('Have Deputy draft them', 'تكليف النائب بصياغتها')}
  </Go>
);
const first = (say: Say, names: OutlineWords) => [
  {
    name: 'risks',
    of: { as: 'boxes', names: names.risks } as const,
    says: [say('Deputy can draft the first ones from the contract', 'يمكن للنائب صياغة أولها من العقد'), say('You read each one before it counts.', 'ولا يُحتسب أي منها قبل تأكيدك له.')] as const,
    go: begin(say),
    second: <Second {...press}>{say('Write one yourself', 'إضافة بند يدويًا')}</Second>,
  },
  { name: 'contract', of: { as: 'dates', names: names.contract } as const, says: say('What the project manager confirms appears here', 'يظهر هنا ما تؤكده إدارة المشروع') },
  { name: 'decisions', of: { as: 'choice', ...names.decisions } as const, says: say('The first question to decide', 'أول سؤال يلزم البتّ فيه'), second: <Second {...press}>{say('Write one yourself', 'إضافة بند يدويًا')}</Second> },
];
const more = (say: Say, names: OutlineWords) => [
  { name: 'tasks', of: { as: 'board', names: names.tasks } as const, says: say('Work planned on the Schedule stands here', 'يظهر هنا العمل المخطط في الجدول الزمني') },
  { name: 'budget', of: { as: 'table', names: names.budget } as const, says: say('A line for each thing the money goes to', 'بند لكل ما يُصرف عليه المال') },
  { name: 'duties', of: { as: 'table', names: names.duties, faces: true } as const, says: say('Who answers for each deliverable', 'المسؤول عن كل مُخرَج') },
  { name: 'documents', of: { as: 'sheets', names: names.documents } as const, says: say('Every file of the project', 'ملفات المشروع كلها') },
  { name: 'conversation', of: { as: 'talk', names: names.conversation } as const, says: say('Nobody has said anything yet', 'لم يكتب أحد شيئًا بعد') },
];

const stories: Stories = {
  heads: page(() => <Heads />),
  tones: page(() => <Tones />),
  lead: page(() => <Leads />),
  stacks: page(() => <Stacks />),
  counts: page(() => <Counts />),
  days: page(() => <Times />),
  others: page(() => <Others />),
  over: page(() => <Over />),
  drops: page(() => <Drops />),
  outlines: page(() => <Outlines of={first} />),
  outlinesMore: page(() => <Outlines of={more} />),
};

export default stories;
