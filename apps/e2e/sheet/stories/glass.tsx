import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Line, Rect } from 'react-native-svg';
import { Drawing, Face, Stone, Stones, Tick } from '@/drawings';
import { Band, Brief, Glass, useLook, Words, type GlassProps } from '@/kit';
import { AskField } from '@/kit/frame/AskField';
import { PanelSurface } from '@/kit/frame/PanelSurface';
import { Button } from '@/ui/Button';
import { Shelf, useSay, type Stories } from '../story';
import { manager, whole } from './frame';

/** What liquid glass is made for: a task's panel over its page, the longest page a phone scrolls under its bars, and the one lit button. */

const none = () => undefined;

/** A task's own line: what was done, what is late, and today. Its words stand on the glass itself. */
function TaskLine() {
  const { c } = useLook();
  const say = useSay();
  return (
    <Drawing
      said={say('Started 2 February, due 14 February, 24 days late today', 'بدأت 2 فبراير، والموعد 14 فبراير، ومتأخرة اليوم 24 يومًا')}
      draw={({ width }) => {
        const due = width * 0.34;
        const today = width - 4;
        const days = Array.from({ length: 24 }, (_, i) => due + 8 + ((today - due - 14) * i) / 23);
        return {
          height: 74,
          over: (
            <>
              <Rect x={0} y={34} width={due} height={8} rx={4} fill={c.ink} />
              <Line x1={due} y1={24} x2={due} y2={50} stroke={c.ink} strokeWidth={2} />
              {days.map((x) => (
                <Line key={x} x1={x} y1={26} x2={x} y2={46} stroke={c.late} strokeWidth={2} />
              ))}
              <Line x1={today} y1={22} x2={today} y2={50} stroke={c.today} strokeWidth={2.5} />
            </>
          ),
          labels: [
            { key: 'today', s: width, y: 0, w: 120, a: 'end', silent: true, words: <Words as="small" weight="600" tone="today" grows={1.2}>{say('Today', 'اليوم')}</Words> },
            { key: 'began', s: 0, y: 54, w: due - 8, silent: true, words: <Words as="small" tone="mute" grows={1.2}>{say('Started 2 Feb', 'بدأت 2 فبراير')}</Words> },
            { key: 'due', s: due, y: 54, w: 160, silent: true, words: <Words as="small" weight="600" grows={1.2}>{say('Due 14 Feb', 'الموعد 14 فبراير')}</Words> },
          ],
        };
      }}
    />
  );
}

function Fact({ name, note, end, mark, tone = 'mute' }: { name: string; note: string; end: string; mark: ReactNode; tone?: 'mute' | 'lateInk' | 'riskInk' | 'accentInk' }) {
  const { c } = useLook();
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderColor: c.hair }}>
      <View style={{ paddingTop: 6 }}>{mark}</View>
      <View style={{ flex: 1 }}>
        <Words record tight weight="500">
          {name}
        </Words>
        <Words as="note" tone="mute">
          {note}
        </Words>
      </View>
      <View style={{ maxWidth: '40%' }}>
        <Words as="note" align="end" tone={tone}>
          {end}
        </Words>
      </View>
    </View>
  );
}

function TaskPanel() {
  const say = useSay();
  return (
    <PanelSurface title={say('Write the solution design document', 'كتابة وثيقة تصميم الحل')} mark={<Stone state="late" />} close={say('Close', 'إغلاق')} onClose={none} foot={<AskField label={say('Write a comment', 'اكتب تعليقًا')} ask={say('Send', 'إرسال')} onAsk={none} />}>
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Face initials="YK" side="us" />
          <View style={{ flex: 1 }}>
            <Words weight="500">Yousef Karim</Words>
          </View>
          <Words weight="600" tone="lateInk">
            {say('24 days late', 'متأخرة 24 يومًا')}
          </Words>
        </View>
        <TaskLine />
        <Button label={say('Ask for a date', 'طلب موعد')} variant="primary" size="large" />
        <View>
          <Words as="note" weight="600" heading={3}>
            {say('19 commitments wait on it and the prototype', '19 التزامًا تنتظرها وتنتظر النموذج')}
          </Words>
          <Fact name="Client review of the design" note="Salma Rahman" end={say('waits for both', 'بانتظارهما')} mark={<Stone state="open" />} />
          <Fact name="Set up development and test environments" note="Tariq Habib" end={say('17 days late', 'متأخرة 17 يومًا')} tone="lateInk" mark={<Stone state="late" />} />
          <Fact name="Hosting approved in writing" note="Rami Aoun" end={say('at risk', 'في خطر')} tone="riskInk" mark={<Stone state="risk" />} />
          <Fact name="Solution design accepted" note="Layla Haddad" end={say('yours', 'عليك')} tone="accentInk" mark={<Tick days={5} />} />
        </View>
      </View>
    </PanelSurface>
  );
}

const WORK = ['Write the solution design document', 'UX design and clickable prototype', 'Set up development and test environments', 'Interface specification of the hospital information system', 'Client review of the design', 'Production environment ready'];
const WHO = ['Yousef Karim', 'Dana Yassin', 'Tariq Habib', 'Rami Aoun', 'Salma Rahman', 'Omar Saleh'];

/** As long as a manager's fullest Today, with as much drawn on it. */
function LongPage() {
  const say = useSay();
  return (
    <Brief
      name={say('Good morning, Layla', 'صباح الخير، Layla')}
      home
      ends="quiet"
      top={
        <Words as="lead" heading={1}>
          {say('19 commitments wait on two late tasks', '19 التزامًا تنتظر مهمتين متأخرتين')}
        </Words>
      }
    >
      {WORK.map((first, band) => (
        <Band key={first} ground={band % 2 ? 'quiet' : 'paper'}>
          <Words as="title" heading={2}>
            {say('What waits on it', 'ما ينتظرها')}
          </Words>
          <TaskLine />
          {WORK.map((name, i) => (
            <Fact key={name} name={name} note={WHO[(i + band) % 6]!} end={say(`${i + 3} days late`, `متأخرة ${i + 3} أيام`)} tone={i % 2 ? 'lateInk' : 'mute'} mark={<Stone state={i % 3 ? 'late' : 'open'} />} />
          ))}
          <View style={{ marginTop: 16 }}>
            <Stones of={Array.from({ length: 18 }, (_, i) => (i < 3 ? 'late' : 'open'))} />
          </View>
          <View style={{ marginTop: 16 }}>
            <Button label={say('Ask both for a date', 'سؤالهما عن موعد')} variant="primary" size="large" />
          </View>
        </Band>
      ))}
    </Brief>
  );
}

/** The orange button as it waits, as it is, and as it works. */
function Buttons() {
  const say = useSay();
  const words = say('Ask both for a date', 'سؤالهما عن موعد');
  return (
    <Shelf name={say('The one main action', 'الإجراء الرئيسي')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}>
        <Button label={words} variant="primary" size="large" />
        <Button label={words} variant="primary" />
        <Button label={words} variant="primary" size="large" loading />
        <Button label={words} variant="primary" size="large" disabled />
        <Button label={words} />
      </View>
    </Shelf>
  );
}

/** Every kind of pane side by side over squares, which show how each one bends and evens out what is behind it. */
function Kinds() {
  const { c } = useLook();
  const say = useSay();
  const kinds: [GlassProps['kind'], number, string][] = [
    ['side', 24, say('Sidebar', 'الشريط الجانبي')],
    ['tabs', 40, say('Tab bar', 'شريط التبويب')],
    ['top', 40, say('Top bar', 'الشريط العلوي')],
    ['panel', 24, say('Panel', 'اللوحة')],
  ];
  return (
    <View>
      <View aria-hidden style={{ position: 'absolute', inset: 0, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden' }}>
        {Array.from({ length: 400 }, (_, i) => (
          <View key={i} style={{ width: 40, height: 40, backgroundColor: [c.ink, c.accent, c.paper, c.today, c.paper, c.late, c.faceClient][(i * 3) % 7] }} />
        ))}
      </View>
      <View style={{ padding: 24, gap: 24 }}>
        {kinds.map(([kind, radius, name]) => (
          <Glass key={kind} kind={kind} radius={radius} inner={{ height: 80, flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 24 }}>
            <Words weight="600">{name}</Words>
            <Words tone="mute">{say('quieter', 'أخفت')}</Words>
            <Words tone="lateInk">{say('late', 'متأخر')}</Words>
            <Words tone="today">{say('today', 'اليوم')}</Words>
          </Glass>
        ))}
      </View>
    </View>
  );
}

export default {
  kinds: Kinds,
  button: Buttons,
  task: whole({ facts: manager(), open: 'deputy', panel: <TaskPanel /> }),
  long: whole({ facts: manager(), behind: <LongPage /> }),
} satisfies Stories;
