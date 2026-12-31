import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { down, across, spanBar } from '@almodeer/charts';
import { formatPercent, isolate } from '@almodeer/i18n';
import { corners, marks, roles, typeStyles, type Role, type StyleName } from '@almodeer/tokens';
import { Diamond, Drawing, Face, Shapes, Stone, Stones, Tick, type Label } from '@/drawings';
import { Band, Brief, Col, Cols, edge, Ground, Paper, Part, Target, useFootRoom, useLook, Words, Workbench } from '@/kit';
import { Icon } from '@/ui/Icon';
import { CaretRightIcon } from '@/ui/icons';
import { Press } from '@/ui/Press';
import { page, Shelf, useSay, type Stories } from '../story';

/** The base itself: every type style, colour and mark, the frame of a drawing, and the three page frames with real words in them. */

const SAID: Record<StyleName, [string, string]> = {
  lead: ['8 December', '8 ديسمبر'],
  title: ['Changes tried', 'تغييرات سبقت تجربتها'],
  name: ['Which date holds for testing?', 'أي الموعدين هو المعتمد للاختبار؟'],
  body: ['Nothing recorded since 17 February.', 'لا شيء مسجّل من العميل منذ 17 فبراير.'],
  note: ['Dana Yassin · 50% done', `اكتمل ${formatPercent('ar', 0.5)} · والموعد 10 فبراير`],
  small: ['at the pace so far', 'بالوتيرة الحالية'],
};

function Type() {
  const say = useSay();
  return (
    <>
      {(Object.keys(typeStyles) as StyleName[]).map((as) => (
        <Shelf key={as} name={as}>
          <Words as={as}>{say(...SAID[as])}</Words>
        </Shelf>
      ))}
      <Shelf name={say('two lines of the large thing', 'سطران من العبارة الكبرى')}>
        <Words as="lead" heading={1}>
          {say('Decide which date holds for testing, 15 or 22 June', 'أي الموعدين هو المعتمد للاختبار: 15 أم 22 يونيو؟')}
        </Words>
      </Shelf>
    </>
  );
}

function WordsStory() {
  const say = useSay();
  const [name, setName] = useState('Integrate the hospital information system with the patient portal and test it');
  const { c, letters } = useLook();
  const narrow = { width: 280 } as const;
  return (
    <>
      <Shelf name={say('a record’s name on two lines, cut at a word’s end', 'اسم سجلّ على سطرين يُقطع عند نهاية كلمة')}>
        <View style={narrow}>
          <Words record weight="600">
            {name}
          </Words>
        </View>
        <TextInput
          aria-label="name"
          value={name}
          onChangeText={setName}
          style={[letters('body'), { ...narrow, height: 44, paddingHorizontal: 12, borderWidth: 0, borderRadius: corners.field, color: c.ink, backgroundColor: c.paper, ...edge(c.control) }]}
        />
      </Shelf>
      <Shelf name={say('the same, tight, in both languages', 'الاسم نفسه متقاربًا، باللغتين')}>
        <View style={narrow}>
          <Words record tight weight="600">
            Data migration from the old portal: patients, appointments, messages and invoices
          </Words>
        </View>
        <View style={narrow}>
          <Words record tight weight="600">
            نقل البيانات من البوابة القديمة: المرضى والمواعيد والرسائل والفواتير وسجل الدخول
          </Words>
        </View>
      </Shelf>
      <Shelf name={say('whole, on its own page', 'كاملًا في صفحته')}>
        <View style={narrow}>
          <Words record="whole" as="name">
            Data migration from the old portal: patients, appointments, messages and invoices
          </Words>
        </View>
      </Shelf>
      <Shelf name={say('a name in the other language', 'اسم باللغة الأخرى')}>
        <View style={{ maxWidth: 420 }}>
          <Words>{say('Send “الربط مع نظام المستشفى” to Huda Karimi by 24 March.', 'أرسِل «Hospital data feed» إلى هدى الكريمي قبل 24 مارس، بحسب Annex B.2.')}</Words>
        </View>
      </Shelf>
      <Shelf name={say('kept in one piece: a date, a count, a sum', 'لا يُقسم: موعد وعدد ومبلغ')}>
        {[120, 150, 180].map((width) => (
          <View key={width} style={{ width, borderEndWidth: 1, borderColor: c.hair }}>
            <Words as="note">{say('The testing moves to 15 or 22 June, 64 or 71 days late, and costs SAR 308,654 more', 'ينتقل الاختبار إلى 15 أو 22 يونيو متأخرًا 71 يومًا، ويزيد 308,654 ريالًا')}</Words>
          </View>
        ))}
      </Shelf>
      <Shelf name={say('words inside words, and the tones', 'كلمات داخل كلمات، ودرجاتها')}>
        <Words tone="mute">
          {say('Go-live at the pace so far. ', 'موعد التشغيل بالوتيرة الحالية. ')}
          <Words weight="600" tone="lateInk" piece>
            {say('99 days late', 'متأخر 99 يومًا')}
          </Words>
        </Words>
        <Words tone="riskInk" weight="500">
          {say('At risk', 'معرّض للخطر')}
        </Words>
        <Words tone="today" weight="500">
          {say('Today', 'اليوم')}
        </Words>
      </Shelf>
    </>
  );
}

function Colour() {
  const { appearance, c } = useLook();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}>
      {(Object.keys(roles[appearance]) as Role[]).map((role) => (
        <View key={role} style={{ width: 160, gap: 6 }}>
          <View style={{ height: 48, borderRadius: corners.field, backgroundColor: c[role], borderWidth: 1, borderColor: c.hair }} />
          <Words as="note" weight="600">
            {role}
          </Words>
          <Words as="small" tone="mute">
            {isolate(c[role])}
          </Words>
        </View>
      ))}
    </View>
  );
}

const STATES = { done: ['done', 'منجز'], risk: ['at risk', 'معرّض للخطر'], late: ['late', 'متأخر'], open: ['open', 'مفتوح'], forecast: ['at the pace so far', 'بالوتيرة الحالية'], none: ['no date', 'بلا موعد'] } as const;

function Marks() {
  const say = useSay();
  const { layout } = useLook();
  const row = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 28, rowGap: 14 } as const;
  const beside = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
  return (
    <>
      <Shelf name={say('faces: us, you, the client, a vendor, nobody yet', 'الوجوه: نحن، أنت، العميل، مورّد، لا أحد بعد')}>
        {(['large', layout === 'phone' ? 'phone' : 'medium', 'small'] as const).map((size) => (
          <View key={size} style={row}>
            <Face initials="YK" side="us" size={size} />
            <Face initials="LH" side="you" size={size} />
            <Face initials="HK" side="client" size={size} />
            <Face initials="NC" side="vendor" size={size} />
            <Face size={size} />
          </View>
        ))}
      </Shelf>
      <Shelf name={say('stones', 'الأحجار')}>
        <View style={row}>
          {(Object.keys(STATES) as (keyof typeof STATES)[]).map((state) => (
            <View key={state} style={beside}>
              <Stone state={state} />
              <Words as="note">{say(STATES[state][0], STATES[state][1])}</Words>
            </View>
          ))}
        </View>
        <Stones of={['late', 'late', 'risk', 'risk', 'risk', 'open']} said={say('2 late, 3 at risk, 1 open', '2 متأخر، 3 معرّضة للخطر، 1 مفتوح')} />
      </Shelf>
      <Shelf name={say('ticks: days past, planned, at the pace', 'العلامات: أيام مضت، ومخطط لها، وبالوتيرة الحالية')}>
        <View style={row}>
          <Tick days={14} />
          <Tick days={14} tone="late" />
          <Tick days={14} kind="plan" />
          <Tick days={14} kind="forecast" />
          <Tick days={21} pitch={14} off={(day) => day % 7 === 5 || day % 7 === 6} />
        </View>
      </Shelf>
      <Shelf name={say('diamonds: met, promised, on the way, left', 'المعيّنات: تحقّق، موعود، متوقّع، متروك')}>
        <View style={row}>
          <Diamond state="met" />
          <Diamond state="promised" />
          <Diamond state="forecast" />
          <Diamond state="forecast" tone="late" />
          <Diamond state="left" />
        </View>
      </Shelf>
    </>
  );
}

/** The drawing frame at work: a connector under the words, bars over them, names level with their marks. */
function Frame() {
  const say = useSay();
  const { layout } = useLook();
  const rows = [
    { name: say('Design the patient journeys', 'تصميم رحلات المريض'), note: say('Yousef Karam · due 14 Feb', 'يوسف كرم · الموعد 14 فبراير'), from: 0, days: 24 },
    { name: 'Hospital information system integration', note: say('Dana Yassin · due 10 Feb', 'دانة ياسين · الموعد 10 فبراير'), from: 6, days: 28 },
  ];
  return (
    <Shelf name={say('the frame of a drawing', 'إطار الرسم')}>
      <Drawing
        said={say('Two tasks: 24 days late and 28 days late.', 'مهمتان: إحداهما متأخرة 24 يومًا والأخرى 28 يومًا.')}
        draw={({ width, scale, sizeOf }) => {
          const side = layout === 'phone' ? 150 : 320;
          const end = 70 * scale;
          const at = (day: number) => side + 24 + ((width - side - 24 - end) * day) / 34;
          let y = 0;
          const labels: Label[] = [];
          const bars = rows.map((row, i) => {
            const key = `row${i}`;
            const tall = Math.max(48, sizeOf(key)?.height ?? 0);
            const middle = y + tall / 2;
            labels.push({ key, s: 0, y: middle, w: side, mid: true, words: <RowName name={row.name} note={row.note} /> });
            labels.push({ key: `late${i}`, s: at(row.from + row.days) + 8, y: middle, w: end, mid: true, words: <Words as="note" weight="500" tone="lateInk" piece>{say(`${row.days} days`, `${row.days} يومًا`)}</Words> });
            y += tall + 16;
            return spanBar(at(row.from), at(row.from + row.days), middle, { tone: 'late' });
          });
          labels.push({ key: 'today', s: at(28), y: y + 4, w: 80, a: 'mid', silent: true, words: <Words as="small" tone="today">{say('Today', 'اليوم')}</Words> });
          return {
            height: y + 30,
            under: <Shapes of={[{ d: down(at(28), 0, y), line: 'today', width: 2 }, { d: across(0, width, y), line: 'hair', width: 1 }]} />,
            over: <Shapes of={bars} />,
            labels,
          };
        }}
      />
    </Shelf>
  );
}

function RowName({ name, note }: { name: string; note: string }) {
  return (
    <>
      <Words record tight weight="600">
        {name}
      </Words>
      <Words as="note" tone="mute">
        {note}
      </Words>
    </>
  );
}

/** What every button, link and row is made of: a pointer, a finger and the keyboard find them alike. */
function Presses() {
  const say = useSay();
  const { c } = useLook();
  const [times, setTimes] = useState(0);
  const count = () => setTimes((n) => n + 1);
  const box = { minHeight: 44, paddingHorizontal: 18, borderRadius: corners.choice, justifyContent: 'center', alignSelf: 'flex-start' } as const;
  return (
    <>
      <Shelf name={say('a button, which gives under a press', 'زر يستجيب للضغط')}>
        <Target to={{ onPress: count }} gives style={({ hovered }) => [box, edge(hovered ? c.ink : c.control)]}>
          <Words weight="600">{say(`Presses: ${times}`, `عدد الضغطات: ${times}`)}</Words>
        </Target>
      </Shelf>
      <Shelf name={say('one that can’t be pressed yet, still reached by the keyboard', 'زر لا يُضغط بعد، وتصل إليه لوحة المفاتيح')}>
        <Target to={{ onPress: count }} off style={[box, { backgroundColor: c.fill }]}>
          <Words weight="600" tone="mute">
            {say('Prepare the report', 'إعداد التقرير')}
          </Words>
        </Target>
      </Shelf>
      <Shelf name={say('a row that is a link', 'صف كامل هو رابط')}>
        <Target to={{ href: '/schedule' }} ring="inside" style={({ hovered }) => ({ minHeight: 52, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.hair, backgroundColor: hovered ? c.hover : undefined })}>
          <View style={{ flex: 1 }}>
            <Words weight="600" tight>
              {say('Schedule', 'الجدول الزمني')}
            </Words>
            <Words as="note">{say('28 tasks, 4 done, 5 past their planned finish', '28 مهمة: أُنجزت 4، و5 تجاوزت موعد انتهائها المخطط')}</Words>
          </View>
          <Icon icon={CaretRightIcon} size={14} weight="bold" directional color={c.mute} />
        </Target>
      </Shelf>
    </>
  );
}

function PlanBrief() {
  const say = useSay();
  const { layout } = useLook();
  const groups: [string, [string, string, boolean?][]][] = [
    [say('What we promised', 'ما التزمنا به'), [[say('Contract', 'العقد'), say('13 dates to set', '13 موعدًا ينتظر التحديد')], [say('Documents', 'المستندات'), say('Annex A is missing', 'الملحق A مفقود')]]],
    [say('How we get there', 'كيف نصل إليه'), [[say('Schedule', 'الجدول الزمني'), say('28 tasks, 4 done, 5 past their planned finish', '28 مهمة: أُنجزت 4، و5 تجاوزت موعد انتهائها المخطط')], [say('Budget', 'الميزانية'), say('SAR 308,654 over if costs carry on', 'تجاوز بمبلغ 308,654 ريالًا إذا استمرت التكاليف هكذا')]]],
    [say('What could change it', 'ما قد يغيّره'), [[say('Risks', 'المخاطر'), say('5 of 6 need attention', '5 من 6 بحاجة إلى انتباه'), true]]],
  ];
  return (
    <Brief
      name={say('Plan', 'الخطة')}
      top={
        <>
          <Words as="lead" heading={1}>
            {say('8 December', '8 ديسمبر')}
          </Words>
          <Words tone="mute" style={{ marginTop: 8 }}>
            {say('Go-live at the pace so far. ', 'موعد التشغيل بالوتيرة الحالية. ')}
            <Words weight="600" tone="lateInk" piece>
              {say('99 days late', 'متأخر 99 يومًا')}
            </Words>
          </Words>
        </>
      }
    >
      <Band>
        <Words as="title" heading={2}>
          {say('Changes tried', 'تغييرات سبقت تجربتها')}
        </Words>
        <Words as="note" tone="mute">
          {say('Choose one to see the line bend. Nothing in the plan changes.', 'اختيار أحدها يحرّك الخط، ولا يتغيّر شيء في الخطة.')}
        </Words>
      </Band>
      <Band ground="quiet">
        <Words as="title" heading={2} style={{ marginBottom: 20 }}>
          {say('What the plan rests on', 'ما تقوم عليه الخطة')}
        </Words>
        <Cols apart={28}>
          {groups.map(([group, rows]) => (
            <Col key={group} of={4} narrow={layout === 'tablet' ? 6 : 12}>
              <Words as="note" tone="mute" weight="500">
                {group}
              </Words>
              {rows.map(([name, note, stones]) => (
                <Row key={name} name={name} note={note} stones={!!stones} />
              ))}
            </Col>
          ))}
        </Cols>
      </Band>
    </Brief>
  );
}

function Row({ name, note, stones }: { name: string; note: string; stones: boolean }) {
  const { c } = useLook();
  return (
    <View style={{ minHeight: 52, paddingVertical: 11, borderBottomWidth: 1, borderColor: c.hair, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Words weight="600" tight>
          {name}
        </Words>
        <Words as="note">{note}</Words>
      </View>
      {stones ? <Stones of={['late', 'late', 'risk', 'risk', 'risk', 'open']} /> : null}
    </View>
  );
}

/** What the frame gives a page of its own: the part the page's own bars are laid over. */
function Main({ children }: { children: ReactNode }) {
  return (
    <View role="main" style={{ flex: 1, minHeight: 0 }}>
      {children}
    </View>
  );
}

/** The tool scrolls by itself, as each one does that has the window to itself: with larger text its last rows would be past the foot of its tile, and out of reach. */
function BenchRows() {
  const say = useSay();
  const { c, layout } = useLook();
  const foot = useFootRoom();
  const names = [
    say('Design the patient journeys', 'تصميم رحلات المريض'),
    say('Integrate the hospital system', 'الربط مع نظام المستشفى'),
    say('Build secure messaging', 'بناء الرسائل الآمنة'),
    say('Prepare the test data', 'تجهيز بيانات الاختبار'),
  ];
  const rows = (
    <View style={{ borderTopWidth: 1, borderColor: c.hair }}>
      {Array.from({ length: 14 }, (_, i) => (
        <View key={i} style={{ minHeight: 52, justifyContent: 'center', paddingVertical: 4, borderBottomWidth: 1, borderColor: c.hair }}>
          <Words>{names[i % names.length]}</Words>
        </View>
      ))}
    </View>
  );
  return layout === 'phone' ? rows : (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: foot }}>
      {rows}
    </ScrollView>
  );
}

function Bench() {
  const say = useSay();
  return (
    <Workbench
      name={say('Schedule', 'الجدول الزمني')}
      count={say('28 tasks, 5 late', '28 مهمة، 5 متأخرة')}
      views={<Words as="note" weight="600">{say('Timeline', 'المخطط الزمني')}</Words>}
      row={<Words as="note" tone="mute">{say('Everyone, every phase', 'الجميع، كل المراحل')}</Words>}
      foot={
        <Ground of="raised" style={{ minHeight: 64, borderRadius: corners.card, paddingHorizontal: 20, justifyContent: 'center', boxShadow: useLook().float }}>
          <Words weight="600">{say('3 changes wait for you', '3 تغييرات تنتظر قرارك')}</Words>
        </Ground>
      }
    >
      <BenchRows />
    </Workbench>
  );
}

function Report() {
  const say = useSay();
  const { layout } = useLook();
  return (
    <Paper
      name={say('Client report', 'تقرير العميل')}
      state={say('Prepared today, 09:00', 'أُعدّ اليوم، 09:00')}
      end={layout === 'phone' ? undefined : <Words weight="600">{say('Settle 1 date', 'حسم موعد واحد')}</Words>}
      below={<Words weight="600">{say('Add a part', 'إضافة جزء')}</Words>}
      foot={
        <Ground of="raised" style={{ flex: 1, height: 64, borderRadius: corners.full, justifyContent: 'center', paddingHorizontal: 24, boxShadow: useLook().float }}>
          <Words weight="600">{say('Settle 1 date', 'حسم موعد واحد')}</Words>
        </Ground>
      }
    >
      <Part first note={{ at: 'title', words: <Words as="note" tone="mute">{say('Figures from today, 09:00', 'الأرقام من اليوم، 09:00')}</Words> }}>
        <Words as="title" heading={2}>
          {say('Client progress report', 'تقرير التقدّم إلى العميل')}
        </Words>
        <Words as="note" tone="mute">
          {say('Qamar patient portal, 10 February to 10 March 2027', 'بوابة مرضى قمر، من 10 فبراير إلى 10 مارس 2027')}
        </Words>
      </Part>
      <Part
        note={{
          asks: true,
          words: (
            <>
              <Words as="note" weight="600">
                {say('The plan’s 25 April has moved', 'انتقل موعد الخطة 25 أبريل')}
              </Words>
              <Words as="note">{say('At the pace so far it lands on 30 May. The report still says 25 April.', 'بالوتيرة الحالية يحلّ في 30 مايو، وما زال التقرير يذكر 25 أبريل.')}</Words>
            </>
          ),
        }}
      >
        <Words as="name" heading={3} style={{ marginBottom: 8 }}>
          {say('Summary', 'الملخّص')}
        </Words>
        <Words>{say('The design is with us until 25 April. Once we send it to you, your review takes 10 working days.', 'التصميم لدينا حتى 25 أبريل. وبعد أن نرسله إليكم تستغرق مراجعتكم 10 أيام عمل.')}</Words>
      </Part>
      <Part note={{ words: <Words as="note">{say('This waits for us, not for the client.', 'هذا ينتظرنا نحن، لا العميل.')}</Words> }}>
        <Words as="name" heading={3} style={{ marginBottom: 8 }}>
          {say('What we need from you', 'ما نحتاجه منكم')}
        </Words>
        <Words>{say('Client review of the design', 'مراجعة العميل للتصميم')}</Words>
      </Part>
      <Part
        note={{
          asks: true,
          at: 40,
          words: (
            <>
              <Words as="note" weight="600">
                {say('2 risks are ours alone', 'خطران يخصّاننا وحدنا')}
              </Words>
              <Words as="note">{say('Neither is marked safe to share, so the report names none.', 'لم يُسمح بمشاركة أي منهما، فلا يذكرهما التقرير.')}</Words>
            </>
          ),
        }}
      >
        <Words tone="mute">{say('No change requests this period.', 'لا طلبات تغيير في هذه الفترة.')}</Words>
        <Words tone="mute">{say('No payments this period.', 'لا دفعات في هذه الفترة.')}</Words>
      </Part>
      <Part note={{ at: 'body', words: <Words as="note">{say('This one gave way to the card above it.', 'أفسحت هذه الملاحظة للبطاقة التي فوقها.')}</Words> }}>
        <Words tone="mute">{say('No open issues this period.', 'لا مشكلات مفتوحة في هذه الفترة.')}</Words>
      </Part>
    </Paper>
  );
}

function BarsAndLines() {
  const { layout } = useLook();
  const width = layout === 'phone' ? 330 : 520;
  return (
    <Drawing
      said="Bars and lines"
      draw={() => ({
        height: 120,
        labels: [],
        over: (
          <Shapes
            of={[
              spanBar(0, width, 8, {}),
              spanBar(0, width, 30, { tone: 'late' }),
              spanBar(0, width, 52, { kind: 'plan' }),
              spanBar(0, width, 74, { kind: 'forecast', tone: 'late' }),
              { d: across(0, width, 96), line: 'ink', width: marks.line.past },
              { d: across(0, width, 112), line: 'late', width: marks.line.pace, dash: '10 6' },
            ]}
          />
        ),
      })}
    />
  );
}

/** Two controls whose words and whose errand change by themselves, as a space's tab does while its page opens. Each says beside it which of the two a press did. */
function Changes() {
  const say = useSay();
  const [later, setLater] = useState(false);
  const [did, setDid] = useState<Record<string, string>>({});
  const now = later ? say('Go home', 'إلى الرئيسية') : say('Go back', 'رجوع');
  useEffect(() => {
    const change = () => setTimeout(() => setLater(true));
    window.addEventListener('change-them', change);
    return () => window.removeEventListener('change-them', change);
  }, []);
  const press = (which: string) => () => setDid((was) => ({ ...was, [which]: now }));
  return (
    <>
      <Shelf name={say('in the new look', 'بالمظهر الجديد')}>
        <Target testID="changes-target" to={{ onPress: press('target') }} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Words as="name">{now}</Words>
        </Target>
        <View testID="did-target">
          <Words as="note">{did.target ?? ''}</Words>
        </View>
      </Shelf>
      <Shelf name={say('in the look before it', 'بالمظهر السابق')}>
        <Press testID="changes-press" onPress={press('press')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Words as="name">{now}</Words>
        </Press>
        <View testID="did-press">
          <Words as="note">{did.press ?? ''}</Words>
        </View>
      </Shelf>
    </>
  );
}

export default {
  type: Type,
  words: WordsStory,
  colour: Colour,
  marks: Marks,
  lines: BarsAndLines,
  frame: Frame,
  press: Presses,
  changes: Changes,
  brief: page(PlanBrief),
  workbench: page(() => <Main><Bench /></Main>),
  paper: page(() => <Main><Report /></Main>),
} satisfies Stories;
