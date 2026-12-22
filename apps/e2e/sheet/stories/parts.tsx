import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { headlines, type HeadlineAt, type HeadlineSaid } from '@almodeer/i18n';
import { Act, Answers, Choices, Done, Field, Filter, Go, Heading, LargeThing, Menu, MessageButton, Reason, Second, SourceCard, SourceLink, Sources, Stepper, Tries, useLook, Words, type MessageStep, type Source } from '@/kit';
import { CopyIcon, DownloadSimpleIcon, TrashIcon, UploadSimpleIcon } from '@/ui/icons';
import { headlineExamples } from '../../../../packages/i18n/src/headlineExamples';
import { Shelf, useSay, type Stories } from '../story';
import { clauses, TODAY } from './partsRecords';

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

export default {
  lead: Lead,
  forms: Forms,
  buttons: Buttons,
  sources: SourceStory,
  judging: Judging,
  fields: Fields,
} satisfies Stories;
