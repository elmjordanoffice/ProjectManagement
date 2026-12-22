import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { columnDate, formatPercent, headlines, type HeadlineAt, type HeadlineSaid } from '@almodeer/i18n';
import { Face } from '@/drawings';
import {
  Act,
  Answers,
  Choices,
  CountRow,
  DatedRow,
  Done,
  Facts,
  Field,
  Filter,
  FullTable,
  Go,
  Heading,
  LargeThing,
  Locked,
  Menu,
  MessageButton,
  OpenList,
  Reason,
  RestsOn,
  Row,
  Rows,
  Second,
  SourceCard,
  SourceLink,
  Sources,
  Stepper,
  StonesKey,
  StonesRow,
  Sum,
  Tries,
  useLook,
  Words,
  Workbench,
  type MessageStep,
  type Source,
} from '@/kit';
import { CopyIcon, DownloadSimpleIcon, TrashIcon, UploadSimpleIcon } from '@/ui/icons';
import { headlineExamples } from '../../../../packages/i18n/src/headlineExamples';
import { page, Shelf, useSay, type Stories } from '../story';
import { clauses, long, people, register, TODAY, work } from './partsRecords';

/** The parts of a page, each in all its states, with the demo project's own records in them. */

const nothing = () => undefined;

/** The cards that the sources of a story open. */
function WithSources({ children }: { children: ReactNode }) {
  const { locale } = useLook();
  const say = useSay();
  return (
    <Sources
      card={({ source, onClose }) => {
        const clause = clauses[source.id]!;
        const [before, key, after] = clause.quote;
        return (
          <SourceCard
            source={source}
            place={clause.place}
            quote={{ before, key, after, language: 'en' }}
            note={clause.note ? clause.note[locale === 'ar' ? 1 : 0] : null}
            ways={[{ words: say('Open the document', 'فتح المستند'), href: '/contract' }]}
            onClose={onClose}
          />
        );
      }}
    >
      {children}
    </Sources>
  );
}
function useSource(): (id: string) => Source {
  const { locale } = useLook();
  return (id) => ({ id, label: clauses[id]!.label[locale === 'ar' ? 1 : 0] });
}

/* ---------------------------------------------------------------- the large thing */

type Fill = (at: HeadlineAt, values?: unknown) => HeadlineSaid;

/** Every fixed form there is, filled from the demo project, under its page and its own name. */
function Forms() {
  const { locale } = useLook();
  const at = { locale, today: TODAY };
  return Object.entries(headlines).map(([name, forms]) => (
    <Shelf key={name} name={name}>
      <View style={{ gap: 28 }}>
        {Object.entries(forms as Record<string, Fill>).map(([form, fill]) => {
          const examples = (headlineExamples as Record<string, Record<string, readonly unknown[]>>)[name]?.[form] ?? [undefined];
          return examples.map((values, i) => <LargeThing key={`${form}${i}`} says={fill(at, values)} />);
        })}
      </View>
    </Shelf>
  ));
}

function Lead() {
  const { locale } = useLook();
  const say = useSay();
  const at = { locale, today: TODAY };
  return (
    <>
      <Shelf name={say('two lines', 'سطران')}>
        <LargeThing says={headlines.today.waits(at, { held: 19, late: 2 })} />
      </Shelf>
      <Shelf name={say('two short lines stand on one, off a phone', 'سطران قصيران على سطر واحد خارج الهاتف')}>
        <LargeThing says={headlines.today.more(at)} />
      </Shelf>
      <Shelf name={say('a forecast, with its basis and the ways on', 'توقّع وأساسه')}>
        <LargeThing
          says={headlines.plan.pace(at, { on: '2027-12-08', late: 99 })}
          end={
            <>
              <Act small onPress={nothing}>{say('Show as a list', 'عرضها كقائمة')}</Act>
              <Act small onPress={nothing}>{say('How this is worked out', 'طريقة الحساب')}</Act>
            </>
          }
        />
      </Shelf>
      <Shelf name={say('a sum', 'مبلغ')}>
        <LargeThing says={headlines.budget.over(at, headlineExamples.budget.over[0])} />
      </Shelf>
      <Shelf name={say('a status, with its stone', 'حالة مع حجرها')}>
        <LargeThing says={headlines.report.sees(at, { status: 'risk' })} />
        <LargeThing says={headlines.sponsor.status(at, { status: 'off' })} />
      </Shelf>
      <Shelf name={say('in 240, as beside an open list', 'في عرض 240')}>
        <View style={{ width: 240 }}>
          <LargeThing says={headlines.today.waits(at, { held: 19, late: 2 })} />
        </View>
      </Shelf>
      <Shelf name={say('headings of parts', 'عناوين الأجزاء')}>
        <Heading end={<Act onPress={nothing}>{say('Open the plan', 'فتح الخطة')}</Act>}>{say('Coming up', 'المواعيد القادمة')}</Heading>
        <Heading size="name">{say('If the design comes up', 'إذا سأل العميل عن التصميم')}</Heading>
      </Shelf>
    </>
  );
}

/* ---------------------------------------------------------------- things to press */

const row = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 12 } as const;

function Buttons() {
  const say = useSay();
  const [step, setStep] = useState<MessageStep>('none');
  const [asked, setAsked] = useState(false);
  const draft = () => {
    setStep('drafting');
    setTimeout(() => setStep('drafted'), 600);
  };
  return (
    <>
      <Shelf name={say('the one action, the second, the plain', 'الفعل الأول والثاني والعادي')}>
        <View style={row}>
          <Go onPress={nothing}>{say('Move 24 tasks', 'نقل 24 مهمة')}</Go>
          <Second onPress={nothing}>{say('Brief for the call', 'إحاطة المكالمة')}</Second>
          <Act href="/tasks">{say('Open the tasks', 'فتح المهمتين')}</Act>
          <Act small onPress={nothing}>{say('Show as a list', 'عرضها كقائمة')}</Act>
        </View>
      </Shelf>
      <Shelf name={say('waiting', 'بانتظار الرد')}>
        <View style={row}>
          <Go onPress={nothing} waiting>{say('Move 24 tasks', 'نقل 24 مهمة')}</Go>
          <Second onPress={nothing} waiting>{say('Save', 'حفظ')}</Second>
        </View>
      </Shelf>
      <Shelf name={say('can’t be pressed yet, with its reason', 'لا يمكن ضغطه بعد، مع السبب')}>
        <Go onPress={nothing} notYet={say('Choose what it is first', 'يُختار نوع التغيير أولًا')}>{say('Add the change', 'إضافة التغيير')}</Go>
      </Shelf>
      <Shelf name={say('the width of a card', 'بعرض البطاقة')}>
        <View style={{ maxWidth: 338, gap: 16 }}>
          <Go wide onPress={nothing}>{say('Ask both for a date', 'سؤالهما عن موعد الإنجاز')}</Go>
          <Go wide onPress={nothing} notYet={say('Choose what it is first', 'يُختار نوع التغيير أولًا')}>{say('Add the change', 'إضافة التغيير')}</Go>
        </View>
      </Shelf>
      <Shelf name={say('what was done, in the place of the button', 'ما أُنجز، في مكان الزر')}>
        {asked ? <Done words={say('Asked Yousef and Dana today', 'سُئلا اليوم عن موعد الإنجاز')} undo={() => setAsked(false)} landing="ask" /> : <Second landing="ask" onPress={() => setAsked(true)}>{say('Ask both for a date', 'سؤالهما عن موعد الإنجاز')}</Second>}
        <Done words={say('24 tasks moved', 'نُقلت 24 مهمة')} undo={nothing} />
        <Done words={say('File added today', 'أُضيف الملف اليوم')} />
      </Shelf>
      <Shelf name={say('a message: asked for, being drafted, drafted, sent', 'رسالة: قبل الصياغة وأثناءها وبعدها وبعد الإرسال')}>
        <MessageButton name={say('Message to Salma', 'رسالة إلى العميل')} step={step} as="second" onDraft={draft} onRead={() => setStep('sent')} onUndo={() => setStep('none')} />
        {(['drafting', 'drafted', 'sent'] as const).map((at) => (
          <MessageButton key={at} name={say('Message to Salma', 'رسالة إلى العميل')} step={at} as="second" onDraft={nothing} onRead={nothing} onUndo={nothing} />
        ))}
        <MessageButton name={say('Note to Omar', 'ملاحظة إلى عمر')} step="drafting" as="act" onDraft={nothing} onRead={nothing} onUndo={nothing} />
        <View style={{ maxWidth: 338 }}>
          <MessageButton name={say('Message to Salma', 'رسالة إلى العميل')} step="drafted" as="second" wide onDraft={nothing} onRead={nothing} onUndo={nothing} />
        </View>
      </Shelf>
    </>
  );
}

function SourceStory() {
  const say = useSay();
  const source = useSource();
  return (
    <WithSources>
      <Shelf name={say('inside a sentence, straight after the words it proves', 'داخل جملة، بعد الكلمات التي تثبتها مباشرة')}>
        <View style={{ maxWidth: 460 }}>
          <Words as="note" tone="mute">
            {say('The contract asks for one every two weeks ', 'ينص العقد على تقرير كل أسبوعين ')}
            <SourceLink source={source('6.2')} />
            {say(' and one every month ', ' وعلى تقرير كل شهر ')}
            <SourceLink source={source('B.3')} after="." />
            {say(' The environment is due on 15 May ', ' وموعد البيئة 15 مايو ')}
            <SourceLink source={source('B.5')} after="." />
          </Words>
        </View>
      </Shelf>
      <Shelf name={say('after a heading', 'بعد عنوان')}>
        <Words as="name" heading={3}>
          {say('Is Bayan Hosting approved in writing? ', 'هل اعتُمدت شركة الاستضافة كتابيًا؟ ')}
          <SourceLink source={source('B.4')} />
        </Words>
      </Shelf>
    </WithSources>
  );
}

/* ---------------------------------------------------------------- answers, choices and fields */

function Judging() {
  const say = useSay();
  const [asked, setAsked] = useState<string | null>(null);
  const [turned, setTurned] = useState<string | null>('better');
  const [date, setDate] = useState<string | null>(null);
  const [way, setWay] = useState<string | null>('covered');
  const [kept, setKept] = useState<string | null>(null);
  const [tried, setTried] = useState<string | null>('build');
  const often = [
    { id: 'weeks', words: say('Every two weeks', 'كل أسبوعين'), does: say('to the client', 'إلى العميل') },
    { id: 'month', words: say('Every month', 'كل شهر'), does: say('to the steering committee', 'إلى اللجنة التوجيهية') },
    { id: 'both', words: say('Both', 'كلاهما'), does: say('one to each', 'تقرير لكل جهة') },
  ];
  return (
    <>
      <Shelf name={say('two answers', 'إجابتان')}>
        <View style={{ maxWidth: 440 }}>
          <Answers label={say('Is Bayan Hosting approved in writing?', 'هل اعتُمدت شركة الاستضافة كتابيًا؟')} answers={[{ id: 'yes', words: say('Yes, in writing', 'نعم، كتابيًا') }, { id: 'no', words: say('Not yet', 'ليس بعد') }]} chosen={asked} onAnswer={setAsked} />
        </View>
      </Shelf>
      <Shelf name={say('three, each with what it does; one under the other where one doesn’t fit', 'ثلاث، ولكل منها أثرها')}>
        <View style={{ maxWidth: 560 }}>
          <Answers label={say('How often is a report owed?', 'كل كم يُرفع التقرير؟')} answers={often} chosen="month" onAnswer={nothing} />
        </View>
        <View style={{ maxWidth: 338 }}>
          <Answers label={say('How often is a report owed?', 'كل كم يُرفع التقرير؟')} answers={often} chosen={null} onAnswer={nothing} />
        </View>
      </Shelf>
      <Shelf name={say('four short ones, two by two', 'أربع قصيرة، اثنتان اثنتان')}>
        <View style={{ maxWidth: 420 }}>
          <Answers
            label={say('How did it turn out?', 'كيف كانت النتيجة؟')}
            answers={[
              { id: 'as', words: say('As expected', 'كما كان متوقعًا') },
              { id: 'better', words: say('Better', 'أفضل من المتوقع') },
              { id: 'worse', words: say('Worse', 'أسوأ من المتوقع') },
              { id: 'mixed', words: say('Mixed', 'متفاوتة') },
            ]}
            chosen={turned}
            onAnswer={setTurned}
          />
        </View>
      </Shelf>
      <Shelf name={say('the reason, and the reason kept', 'السبب، والسبب بعد حفظه')}>
        <View style={{ maxWidth: 480, gap: 20 }}>
          <Reason label={say('What covers it', 'ما يعالجه')} help={say('Kept with the rehearsal, with who answered and when.', 'يُحفظ مع التمرين، مع اسم من أجاب ووقت الإجابة.')} kept={kept} onSave={setKept} />
          <Reason label={say('Why', 'السبب')} kept="The second developer starts on 21 March and takes over the integration." onSave={nothing} />
        </View>
      </Shelf>
      <Shelf name={say('choices: dates, and things', 'خيارات: مواعيد وأشياء')}>
        <Choices
          label={say('Which date holds for testing?', 'أي الموعدين هو المعتمد للاختبار؟')}
          choices={[
            { id: '15', words: say('15 June', '15 يونيو'), note: say('Clause 4.3', 'البند 4.3'), date: true },
            { id: '22', words: say('22 June', '22 يونيو'), note: say('Annex B, B.2', 'الملحق B، B.2'), date: true },
          ]}
          chosen={date}
          onChoose={setDate}
        />
        <Choices
          label={say('What do we do about it?', 'ما الذي نفعله حياله؟')}
          choices={[
            { id: 'covered', words: say('We have this covered', 'لدينا ما يعالج ذلك') },
            { id: 'risk', words: say('Make it a risk', 'تحويله إلى خطر'), note: say('In Risks and issues', 'في المخاطر والمشكلات') },
            { id: 'no', words: say('Not likely here', 'مستبعد هنا') },
          ]}
          chosen={way}
          onChoose={setWay}
        />
      </Shelf>
      <Shelf name={say('ways to try', 'ما يمكن تجربته')}>
        <View style={{ maxWidth: 440 }}>
          <Tries
            label={say('What could change it', 'ما قد يغيّره')}
            tries={[
              { id: 'build', words: say('Start the build while the design is reviewed', 'بدء البناء أثناء مراجعة التصميم'), note: say('Go-live 26 days sooner', 'التشغيل أبكر بـ26 يومًا') },
              { id: 'dev', words: say('Add a second developer for eight weeks', 'إضافة مطور ثانٍ لثمانية أسابيع'), note: say('Integration 14 days sooner', 'الربط أبكر بـ14 يومًا') },
            ]}
            chosen={tried}
            onTry={setTried}
            others={[{ id: 'ask', words: say('Ask both for a date', 'سؤالهما عن موعد الإنجاز'), note: say('Moves no date', 'لا يغيّر أي موعد'), action: <Act small onPress={nothing}>{say('Write the message', 'صياغة الرسالة')}</Act> }]}
          />
        </View>
      </Shelf>
    </>
  );
}

function Fields() {
  const say = useSay();
  const { locale } = useLook();
  const [name, setName] = useState('');
  const [date, setDate] = useState(say('31 Febuary', '31 فبرير'));
  const [likely, setLikely] = useState(3);
  const [impact, setImpact] = useState(5);
  const [show, setShow] = useState('all');
  const LIKELY = [['Rare', 'نادر'], ['Unlikely', 'مستبعد'], ['Possible', 'ممكن'], ['Likely', 'مرجّح'], ['Almost certain', 'شبه مؤكد']] as const;
  const IMPACT = [['Negligible', 'ضئيل'], ['Minor', 'طفيف'], ['Moderate', 'متوسط'], ['Major', 'كبير'], ['Severe', 'جسيم']] as const;
  const at = locale === 'ar' ? 1 : 0;
  return (
    <>
      <Shelf name={say('fields', 'حقول')}>
        <View style={{ maxWidth: 420, gap: 20 }}>
          <Field label={say('Name', 'الاسم')} value={name} onChange={setName} placeholder={say('What is it called?', 'ما اسمه؟')} help={say('As people here call it.', 'كما يسميه الناس هنا.')} />
          <Field label={say('Date', 'الموعد')} value={date} onChange={setDate} error={say('Write a day and a month, such as 28 February', 'يُكتب اليوم والشهر، مثل 28 فبراير')} />
          <Field label={say('Final cost', 'التكلفة النهائية')} kind="number" value="3600000" onChange={nothing} end={say('SAR', 'ريال')} />
          <Field label={say('Company', 'الشركة')} value="Bayan Hosting" onChange={nothing} />
          <Field label={say('Find a name', 'البحث عن اسم')} unlabelled kind="search" value="" placeholder={say('Find a name', 'البحث عن اسم')} onChange={nothing} />
          <Field label={say('Why?', 'ما السبب؟')} kind="lines" value={say('The hosting form went out on 21 February and nothing came back.', 'أُرسل نموذج الاستضافة في 21 فبراير ولم يصل رد.')} onChange={nothing} help={say('The words of the contract stay beside it.', 'تبقى كلمات العقد بجانبها.')} />
        </View>
      </Shelf>
      <Shelf name={say('steppers, one of them at its end', 'درجتان، إحداهما عند آخرها')}>
        <Stepper label={say('Likelihood', 'الاحتمال')} value={likely} from={1} to={5} sayOf={(n) => LIKELY[n - 1]![at]} onChange={setLikely} />
        <Stepper label={say('Impact', 'الأثر')} value={impact} from={1} to={5} sayOf={(n) => IMPACT[n - 1]![at]} onChange={setImpact} />
      </Shelf>
      <Shelf name={say('a filter; a kind with nothing in it isn’t offered', 'تصفية، ولا يُعرض نوع فارغ')}>
        <Filter label={say('Show', 'عرض')} kinds={[{ id: 'all', words: say('All', 'الكل') }, { id: 'risks', words: say('Risks', 'المخاطر') }, { id: 'issues', words: say('Issues', 'المشكلات'), count: 0 }, { id: 'relied', words: say('Relied on', 'ما نعتمد عليه') }]} chosen={show} onChoose={setShow} />
        <Filter label={say('Show', 'عرض')} kinds={[{ id: 'all', words: say('All', 'الكل'), count: 28 }, { id: 'late', words: say('Late', 'المتأخرة'), count: 5 }, { id: 'mine', words: say('Mine', 'مهامي'), count: 3 }]} chosen="late" onChoose={nothing} />
      </Shelf>
      <Shelf name={say('a menu', 'قائمة')}>
        <Menu
          label={say('More', 'المزيد')}
          button={({ open, onPress }) => (
            <Act onPress={onPress} opens={{ id: 'more', open }}>
              {say('More', 'المزيد')}
            </Act>
          )}
          groups={[
            [
              { words: say('Copy as text', 'نسخ كنص'), icon: CopyIcon, onPress: nothing },
              { words: say('Download as a file', 'تنزيل كملف'), icon: DownloadSimpleIcon, onPress: nothing },
              { words: say('Add from a file', 'إضافة من ملف'), icon: UploadSimpleIcon, href: '/import' },
            ],
            [
              { words: say('By date', 'حسب الموعد'), on: true, onPress: nothing },
              { words: say('By person', 'حسب الشخص'), on: false, onPress: nothing },
            ],
            [{ words: say('Remove the entry', 'حذف البند'), icon: TrashIcon, quiet: true, onPress: nothing }],
          ]}
        />
      </Shelf>
    </>
  );
}

/* ---------------------------------------------------------------- lists and tables */

function Lists() {
  const say = useSay();
  const source = useSource();
  const { layout } = useLook();
  const width = { maxWidth: 620 };
  return (
    <WithSources>
      <Shelf name={say('dated rows: what falls in the next two weeks', 'صفوف مؤرخة: ما يحلّ خلال أسبوعين')}>
        <View style={width}>
          <Rows>
            <DatedRow today={TODAY} when={{ on: '2027-03-16' }} name="Second developer for the integration" who={[people.omar]} note={say('to approve', 'بانتظار الاعتماد')} open={{ href: '/decisions/1' }} />
            <DatedRow today={TODAY} when={{ on: '2027-03-21' }} name="Build secure messaging" who={[people.sami]} note={say('no check-in yet', 'لا تقدير بعد')} open={{ href: '/tasks/5' }} />
            <DatedRow today={TODAY} when={{ on: '2027-03-24' }} name={<>{say('Off track, unless go-live at the pace so far comes back to 31 August', 'خارج المسار، ما لم يرجع موعد التشغيل بالوتيرة الحالية إلى 31 أغسطس')}</>} note={say('The status the sponsor will see', 'الحالة التي سيراها الراعي')} open={{ href: '/report' }} />
          </Rows>
        </View>
      </Shelf>
      <Shelf name={say('one of them dated twice, one in another year, a source of its own, two people', 'أحدها بموعدين، وآخر في سنة أخرى، ومعه مصدره، ولشخصين')}>
        <View style={width}>
          <Rows>
            <DatedRow today={TODAY} two when={{ on: '2027-04-11' }} name={long.en} who={[people.tariq, people.yousef]} note={<Words weight="600" tone="lateInk">{say('3 days late', 'متأخر 3 أيام')}</Words>} open={{ href: '/tasks/6' }} caret />
            <DatedRow today={TODAY} two when={{ on: '2027-06-15', or: '2027-06-22' }} name="Release for user acceptance testing" note={<>{say('The contract holds both dates ', 'والموعدان كلاهما في العقد ')}<SourceLink source={source('B.2')} /></>} open={{ href: '/plan' }} />
            <DatedRow today={TODAY} two when={{ on: '2028-02-29' }} name={long.ar} note={say('In the contract', 'في العقد')} />
          </Rows>
        </View>
      </Shelf>
      <Shelf name={say('rows: a person, a page behind this one, a plain way in', 'صفوف: شخص، وصفحة خلف هذه الصفحة، ومدخل عادي')}>
        <View style={width}>
          <Rows label={say('The team', 'الفريق')}>
            <Row mark={<Face initials="YK" side="us" />} name="Yousef Karim" note={<Facts of={[say('Solution architect', 'مهندس الحلول'), say('two tasks', 'مهمتان')]} />} end={say('Tasks, risks', 'المهام والمخاطر')} open={{ href: '/people/yk' }} />
            <Row mark={<Face initials="SR" side="client" />} name="Salma Rahman" note="Qamar Health Cluster" open={{ href: '/people/sr' }} here />
          </Rows>
          <Rows>
            <Row plain name={<>{say('The client’s side of the plan', 'جانب العميل من الخطة')}</>} note={say('What each side owes the other', 'ما على كل طرف للآخر')} open={{ href: '/plan/client' }} caret />
            <Row plain name="Hosting approval takes weeks, not days" note={<>{say('A way to fail, in the Rehearsal room ', 'سيناريو فشل، في غرفة التمرين ')}<SourceLink source={source('B.4')} /></>} open={{ href: '/rehearsal' }} caret />
          </Rows>
        </View>
      </Shelf>
      <Shelf name={say('when you have time: work with no date', 'حين يتسع الوقت: عمل بلا موعد')}>
        <View style={width}>
          <Rows>
            <CountRow count={3} words={say('points to answer on the charter', 'نقاط في الميثاق بانتظار الإجابة')} open={{ href: '/charter' }} />
            <CountRow count={13} words={say('contract dates to set', 'موعدًا في العقد ينتظر التحديد')} open={{ href: '/contract' }} />
          </Rows>
        </View>
      </Shelf>
      <Shelf name={say('stones in a row, what the plan rests on, and the key once under them', 'حالات في صف، وما تقوم عليه الخطة، ومفتاحها مرة واحدة')}>
        <StonesRow of={['done', 'done', 'open', 'open', 'open']} words={say('2 of 5 ready', '2 من 5 جاهزة')} />
        <View style={width}>
          <Rows>
            <RestsOn name={say('Contract', 'العقد')} fact={say('Three dates disagree', 'ثلاثة مواعيد متعارضة')} missing open={{ href: '/contract' }} />
            <RestsOn name={say('Risks and issues', 'المخاطر والمشكلات')} fact={say('Two past the date to check', 'بندان تجاوزا موعد المراجعة')} missing stones={['late', 'late', 'risk', 'risk', 'risk', 'open']} open={{ href: '/risks' }} />
            <RestsOn name={say('Team and roles', 'الفريق والأدوار')} fact={say('Every role is filled', 'كل الأدوار مشغولة')} open={{ href: '/team' }} />
          </Rows>
          <StonesKey
            of={[
              { state: 'late', words: say('past its date', 'تجاوز موعده') },
              { state: 'risk', words: say('needs attention', 'بحاجة إلى انتباه') },
              { state: 'open', words: say('open', 'مفتوح') },
            ]}
          />
        </View>
      </Shelf>
      <Shelf name={say('locked, folded each time its page opens', 'مقفل، ومطوي عند كل فتح')}>
        <Locked
          end={
            <>
              <Act small href="/meeting">{say('Prepare another meeting', 'التحضير لاجتماع آخر')}</Act>
              <Act small href="/since">{say('What changed since you last looked', 'ما تغيّر منذ آخر زيارة')}</Act>
            </>
          }
        >
          <Words style={{ marginTop: 4 }}>{say('Your ten working days would run from 22 March to 4 April, if both finish as planned.', 'أيام العمل العشرة لمراجعتكم تمتد من 22 مارس إلى 4 أبريل، إذا انتهت المهمتان كما هو مخطط.')}</Words>
        </Locked>
      </Shelf>
      <Shelf name={say('a sum that can be worked out again', 'حساب يمكن إعادته')}>
        <Sum left="60 + 20 + 9 + 10" right="99" />
        <View style={{ width: layout === 'phone' ? 160 : 200 }}>
          <Sum left="1,284,000 ÷ 0.92" right="1,395,652" />
        </View>
      </Shelf>
    </WithSources>
  );
}

function useRegister() {
  const { locale } = useLook();
  const at = locale === 'ar' ? 1 : 0;
  const says = { late: ['past its date', 'تجاوز موعده'], risk: ['needs attention', 'بحاجة إلى انتباه'], open: ['open', 'مفتوح'] };
  return register.map((group, i) => ({ id: `g${i}`, title: group.title[at], entries: group.entries.map((entry) => ({ ...entry, note: <Facts of={entry.note[at].split(' · ')} />, said: says[entry.state][at]! })) }));
}

/** The register as its page has it: the list on the grey, its open entry beside it. */
function Register({ many = false }: { many?: boolean }) {
  const say = useSay();
  const { layout } = useLook();
  const phone = layout === 'phone';
  const [open, setOpen] = useState<string | null>(phone ? null : 'R1');
  const [kind, setKind] = useState('all');
  const groups = useRegister();
  const entry = groups.flatMap((group) => group.entries).find((one) => one.id === open);
  const later = many ? [{ id: 'later', title: say('Later', 'لاحقًا'), entries: Array.from({ length: 13 }, (_, i) => ({ ...groups[3]!.entries[0]!, id: `L${i}`, name: `${work[i % work.length]!.name} (${i + 1})` })) }] : [];
  return (
    <OpenList
      groups={[...groups, ...later]}
      open={open}
      onOpen={setOpen}
      above={
        <>
          <Heading size={layout === 'desktop' || phone ? 'title' : 'name'}>{say('Risks and issues', 'المخاطر والمشكلات')}</Heading>
          <Words as="note" tone="mute" style={{ marginBottom: 8 }}>
            {say('6 entries, 5 need attention', '6 بنود، 5 منها بحاجة إلى انتباه')}
          </Words>
          <Filter label={say('Show', 'عرض')} kinds={[{ id: 'all', words: say('All', 'الكل') }, { id: 'risks', words: say('Risks', 'المخاطر') }, { id: 'relied', words: say('Relied on', 'ما نعتمد عليه') }]} chosen={kind} onChoose={setKind} />
        </>
      }
      below={
        <>
          <StonesKey of={[{ state: 'late', words: say('past its date', 'تجاوز موعده') }, { state: 'risk', words: say('needs attention', 'بحاجة إلى انتباه') }, { state: 'open', words: say('open', 'مفتوح') }]} />
          <View style={{ marginTop: 14 }}>
            <Act small href="/plan/risks/table">{say('Full table', 'الجدول الكامل')}</Act>
          </View>
        </>
      }
    >
      <Words as="note" tone="mute">{say('Risk, raised today', 'خطر، سُجّل اليوم')}</Words>
      <Words as="name" heading={2} record="whole" style={{ marginBottom: 20 }}>
        {entry?.name ?? ''}
      </Words>
      <LargeThing says={headlines.risks.left({ locale: useLook().locale, today: TODAY }, { n: 5 })} />
      <Words tone="mute" style={{ marginTop: 8 }}>
        {say('If it takes seven weeks again, the environment lands on 13 June, not 30 May. Go-live doesn’t move.', 'إذا استغرق سبعة أسابيع مجددًا، تجهز البيئة في 13 يونيو بدلًا من 30 مايو، ولا يتغيّر موعد التشغيل.')}
      </Words>
      <View style={{ marginTop: 28 }}>
        <Heading size="name">{say('Where it stands today', 'وضعه اليوم')}</Heading>
        <View style={{ height: 12 }} />
        <Answers label={say('Where it stands today', 'وضعه اليوم')} answers={[{ id: 'still', words: say('Still likely', 'ما زال مرجّحًا') }, { id: 'happened', words: say('Happened', 'وقع') }, { id: 'closed', words: say('Closed', 'أُغلق') }]} chosen={null} onAnswer={nothing} />
      </View>
    </OpenList>
  );
}

function Table() {
  const say = useSay();
  const { locale } = useLook();
  const [open, setOpen] = useState<string | null>('3');
  return (
    <Workbench
      name={say('The work', 'العمل')}
      count={say('28 tasks, 5 late', '28 مهمة، 5 متأخرة')}
      row={<Filter label={say('Show', 'عرض')} kinds={[{ id: 'all', words: say('All', 'الكل'), count: 28 }, { id: 'late', words: say('Late', 'المتأخرة'), count: 5 }]} chosen="all" onChoose={nothing} />}
    >
      <FullTable
        label={say('The work', 'العمل')}
        rows={[...work, ...work.map((row) => ({ ...row, id: `${row.id}b` })), ...work.map((row) => ({ ...row, id: `${row.id}c` }))]}
        idOf={(row) => row.id}
        chosen={open}
        onOpen={(row) => setOpen(row.id)}
        columns={[
          { id: 'name', title: say('Task', 'المهمة'), width: 'rest', cell: (row) => row.name, sort: (row) => row.name },
          { id: 'who', title: say('Owner', 'المسؤول'), width: 140, cell: (row) => row.who, sort: (row) => row.who },
          { id: 'waits', title: say('Waits on', 'بانتظار'), width: 160, cell: (row) => row.waits ?? '' },
          { id: 'done', title: say('Done', 'المنجز'), width: 88, end: true, cell: (row) => formatPercent(locale, row.done / 100), sort: (row) => row.done },
          { id: 'due', title: say('Due', 'الموعد'), width: 100, end: true, cell: (row) => columnDate(locale, TODAY, { on: row.due }), sort: (row) => row.due },
          { id: 'plan', title: say('If the rest goes to plan', 'إن سار الباقي حسب الخطة'), width: 168, end: true, cell: (row) => columnDate(locale, TODAY, { on: row.plan }), sort: (row) => row.plan },
        ]}
      />
    </Workbench>
  );
}

export default {
  lead: Lead,
  forms: Forms,
  buttons: Buttons,
  sources: SourceStory,
  judging: Judging,
  fields: Fields,
  lists: Lists,
  openlist: page(() => <Register />),
  folded: page(() => <Register many />),
  table: page(() => <Table />),
} satisfies Stories;
