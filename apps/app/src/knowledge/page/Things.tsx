/** What Knowledge keeps, each kind in its own shape: a guide is its page, a contact a face with the way to write to them, a term its meaning, a question its answer. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { firstName, formatDate, formatNumber, interpolate, isolate, isolateName, knowledgePageWords, slipDay, slipSum, termName, textDirection, type Locale } from '@almodeer/i18n';
import { Face } from '../../drawings';
import { Act, Acts, Col, Cols, Facts, Row, Rows, useCopy, useLook, Words, type Person } from '../../kit';
import { Cover, FiledRow, type CoverOf } from '../../kit/sheet';
import { WriteTo } from '../../matters/WriteTo';
import { useSession } from '../../state/session';
import { initialsOf } from '../../ui';
import type { LibraryItem, OrgLesson } from '../data';
import { lessonHref, Opens } from './Offered';
import { KINDS, linesOf, newest, type Thing, type ThingKind } from './ways';

/** What one of its kind is called, and what all of them are. */
export function useKindWords() {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale);
  const { kind, kinds } = m.knowledge.library;
  return {
    one: (of: ThingKind) => (of === 'lesson' ? w.lesson.name : of === 'client_question' ? w.library.asked : kind[of]),
    all: (of: ThingKind) => (of === 'lesson' ? w.library.lessons : kinds[of]),
  };
}

const field = (item: LibraryItem, key: string): string | null => {
  const value = (item.fields as Record<string, unknown>)[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
};
export { field as fieldOf };

/** A guide or a template as the head of its own page. */
export function coverOf(item: LibraryItem): CoverOf {
  const language: Locale = textDirection(`${item.title} ${item.body}`, 'ltr') === 'rtl' ? 'ar' : 'en';
  return { language, lines: [{ as: 'title', text: item.title }, ...linesOf(item.body).slice(0, 14).map((l) => (l.as === 'heading' ? { as: 'heading' as const, text: l.text } : { as: 'text' as const, text: l.as === 'item' ? `– ${l.text}` : l.text }))] };
}

/** "Word file", from its name. */
export function fileKind(locale: Locale, item: LibraryItem): string {
  const { file } = knowledgePageWords(locale).library;
  const end = field(item, 'fileName')?.split('.').at(-1)?.toLowerCase() ?? '';
  return (file as Record<string, string>)[end.replace(/^doc$/, 'docx').replace(/^xls$/, 'xlsx').replace(/^ppt$/, 'pptx')] ?? file.other;
}

/** "Due for a check since 1 March". Beside it the Library only says what was checked today. */
function Due({ on, today }: { on: string; today: string }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).library;
  return (
    <Words as="note" tone="mute">
      <Words as="note" weight="600">
        {w.due}
      </Words>
      {` ${interpolate(w.since, { date: slipDay({ locale, today }, on) })}`}
    </Words>
  );
}

/** Writes to somebody, or gives their address. */
export function Reach({ name, email, onWrite }: { name: string; email: string; onWrite: () => void }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).library;
  const { copy, byHand } = useCopy();
  return (
    <View style={{ gap: 8 }}>
      <Acts>
        <Act small onPress={onWrite}>
          {interpolate(w.writeTo, { name: isolateName(locale, firstName(name)) })}
        </Act>
        <Act small said={`${w.address}: ${email}`} onPress={() => void copy(email, w.copied)}>
          {w.address}
        </Act>
      </Acts>
      {byHand}
    </View>
  );
}

/** A contact as the drawings take them: on the client's side, or ours where they are one of us. */
export const contactFace = (item: LibraryItem, us: string): Person => ({ name: item.title, initials: initialsOf(item.title), side: field(item, 'organisation') === us ? 'us' : 'client' });

export function ContactFace({ item }: { item: LibraryItem }) {
  const { org } = useSession();
  return <Face {...contactFace(item, org.name)} size="small" />;
}

/** "IT lead, Qamar Health Cluster". */
const doing = (locale: Locale, item: LibraryItem): string =>
  [field(item, 'roleTitle'), field(item, 'organisation')]
    .filter((x) => x !== null)
    .map((x) => isolateName(locale, x))
    .join(locale === 'ar' ? '، ' : ', ');

export interface ThingProps {
  of: Thing;
  today: string;
  /** Opens an item of the Library beside the page. */
  onOpen: (id: string) => void;
}

const amountOf = (locale: Locale, { costOrSaving: c, digits }: OrgLesson): string | null => (c ? `${slipSum(locale, String(c.amountMinor), digits, c.currency)} ${knowledgePageWords(locale).last[c.kind]}` : null);

export function ThingShape({ of, today, onOpen }: ThingProps) {
  const { locale } = useLook();
  const { org } = useSession();
  if ('lesson' in of) {
    const { lesson: l } = of;
    const amount = amountOf(locale, l);
    return (
      <View style={{ gap: 4 }}>
        <Opens as="body" to={{ href: lessonHref(l.id) }}>
          {l.title}
        </Opens>
        {l.nextTime ? <Words record="whole">{l.nextTime}</Words> : null}
        {amount ? (
          <Words as="note" tone="mute">
            {amount}
          </Words>
        ) : null}
      </View>
    );
  }
  const { item } = of;
  const open = { onPress: () => onOpen(item.id) };
  const due =
    item.due && item.reviewOn ? (
      <Due on={item.reviewOn} today={today} />
    ) : item.lastCheckedOn === today ? (
      <Words as="note" tone="mute">
        {knowledgePageWords(locale).library.checkedToday}
      </Words>
    ) : null;
  switch (item.kind) {
    case 'guide':
    case 'template_file':
      return (
        <FiledRow cover={() => <Cover of={coverOf(item)} width={64} />} name={item.title} record="whole" notes={[]} to={open}>
          {item.kind === 'template_file' ? (
            <Words as="note" tone="mute" record={item.body ? 'longer' : false}>
              {item.body || fileKind(locale, item)}
            </Words>
          ) : null}
          {due}
        </FiledRow>
      );
    case 'contact': {
      const email = field(item, 'email');
      return (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ContactFace item={item} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Opens as="body" tight to={open}>
                {item.title}
              </Opens>
              <Words as="note" tone="mute">
                {doing(locale, item)}
              </Words>
            </View>
          </View>
          <Words record="whole">{field(item, 'askAbout') ?? ''}</Words>
          {email ? (
            <View>
              <Words as="note" record="whole">
                {email}
              </Words>
              <WriteTo to={contactFace(item, org.name)} email={email} about="">
                {(write) => <Reach name={item.title} email={email} onWrite={write} />}
              </WriteTo>
            </View>
          ) : null}
          {due}
        </View>
      );
    }
    case 'term':
      return (
        <View style={{ gap: 2 }}>
          <Opens as="body" to={open}>
            {termName(locale, item)}
          </Opens>
          <Words as="note" record="whole">
            {item.body}
          </Words>
        </View>
      );
    case 'client_question':
      return (
        <View style={{ gap: 4 }}>
          <Opens as="body" to={open}>
            {item.title}
          </Opens>
          <Words record={4}>{item.answer}</Words>
          {due}
        </View>
      );
  }
}

const Listed = ({ label, gap, children }: { label: string; gap: number; children: ReactNode[] }) => (
  <View role="list" aria-label={label} style={{ gap }}>
    {children}
  </View>
);

/** So many of a kind stand whole under its name; past that, its three newest and the way to all of them. */
const WHOLE = 4;
const NEWEST = 3;
/** Past this many of a kind, every kind is a short list under its own name. */
export const LARGE = 12;

/** One kind under its quiet name, on the page that shows everything. */
export function KindBlock({ kind, of, onAll, children, ...at }: Omit<ThingProps, 'of'> & { kind: ThingKind; of: readonly Thing[]; onAll: () => void; /** What the page says of them before it shows any. */ children?: ReactNode }) {
  const { locale } = useLook();
  const words = useKindWords();
  const shown = of.length > WHOLE ? newest(of).slice(0, NEWEST) : of;
  return (
    <View style={{ gap: 10 }}>
      <Words as="note" tone="mute" heading={3}>
        {of.length > 1 || kind === 'lesson' ? words.all(kind) : words.one(kind)}
      </Words>
      {children}
      {shown.length ? (
        <Listed label={words.all(kind)} gap={kind === 'term' ? 16 : 20}>
          {shown.map((t) => (
            <View key={t.id} role="listitem">
              <ThingShape of={t} {...at} />
            </View>
          ))}
        </Listed>
      ) : null}
      {shown.length < of.length ? <AllOf kind={kind} n={of.length} locale={locale} onPress={onAll} /> : null}
    </View>
  );
}

export function AllOf({ kind, n, locale, onPress }: { kind: ThingKind; n: number; locale: Locale; onPress: () => void }) {
  const words = useKindWords();
  const w = knowledgePageWords(locale).library;
  const count = { count: formatNumber(locale, n) };
  return (
    <Acts>
      <Act small said={interpolate(w.allSaid, { ...count, kind: words.all(kind) })} onPress={onPress}>
        {interpolate(w.all, count)}
      </Act>
    </Acts>
  );
}

/** One thing in a line, where there are too many for their shapes. */
export function ThingRow({ of, onOpen, labelled = false }: Pick<ThingProps, 'of' | 'onOpen'> & { /** It says its kind, because the list isn't all of one. */ labelled?: boolean }) {
  const { locale } = useLook();
  const words = useKindWords();
  const kind = labelled ? words.one(of.is) : null;
  const says = (more: string | null) => (kind && more ? <Facts of={[kind, more]} /> : (kind ?? more));
  if ('lesson' in of) return <Row name={of.lesson.title} note={says(amountOf(locale, of.lesson))} open={{ href: lessonHref(of.id) }} />;
  const { item } = of;
  const face = item.kind === 'guide' || item.kind === 'template_file' ? <Cover of={coverOf(item)} width={32} /> : item.kind === 'contact' ? <ContactFace item={item} /> : undefined;
  return <Row face={face} name={termName(locale, item)} note={says(item.kind === 'contact' ? doing(locale, item) : null)} open={{ onPress: () => onOpen(item.id) }} />;
}

/** One kind as a short list under its name and its count, where a kind holds more than a page can show. */
export function LargeBlock({ kind, of, onOpen, onAll }: Pick<ThingProps, 'onOpen'> & { kind: ThingKind; of: readonly Thing[]; onAll: () => void }) {
  const { locale } = useLook();
  const words = useKindWords();
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16 }}>
        <Words as="name" heading={3} figures>
          {words.all(kind)}{' '}
          <Words as="name" weight="500" tone="mute">
            {formatNumber(locale, of.length)}
          </Words>
        </Words>
        {of.length > NEWEST ? <AllOf kind={kind} n={of.length} locale={locale} onPress={onAll} /> : null}
      </View>
      <Rows label={words.all(kind)}>
        {newest(of).slice(0, NEWEST).map((t) => (
          <ThingRow key={t.id} of={t} onOpen={onOpen} />
        ))}
      </Rows>
    </View>
  );
}

/** Things of several kinds side by side, each under what it is. `labelled`: each says its kind, because they aren't all of one. */
export function Grid({ of, label, labelled, ...at }: Omit<ThingProps, 'of'> & { of: readonly Thing[]; label: string; labelled: boolean }) {
  const words = useKindWords();
  const { layout } = useLook();
  return (
    <View role="list" aria-label={label}>
      <Cols apart={layout === 'phone' ? 28 : 40}>
        {(labelled ? KINDS.flatMap((k) => of.filter((t) => t.is === k)) : of).map((t) => (
          <Col key={t.id} of={4} narrow={6}>
            <View role="listitem" style={{ gap: 6 }}>
              {labelled ? (
                <Words as="note" tone="mute">
                  {words.one(t.is)}
                </Words>
              ) : null}
              <ThingShape of={t} {...at} />
            </View>
          </Col>
        ))}
      </Cols>
    </View>
  );
}

/** Lessons as a list: where each is from, when, and what it cost or saved. */
export function LessonRows({ of, label, today }: { of: readonly OrgLesson[]; label: string; today: string }) {
  const { locale, m, layout } = useLook();
  const stages = m.archive.stages as Record<string, string>;
  const day = (on: string) => (on.slice(0, 4) === today.slice(0, 4) ? slipDay({ locale, today }, on) : formatDate(locale, on, 'medium'));
  return (
    <Rows label={label}>
      {of.map((l) => (
        <Row
          key={l.id}
          name={l.title}
          note={[isolate(l.projectName), day(l.recordedOn), l.stage ? stages[l.stage] : null].filter(Boolean).join(locale === 'ar' ? '، ' : ', ')}
          end={amountOf(locale, l) ?? undefined}
          open={{ href: lessonHref(l.id) }}
          caret={layout !== 'phone'}
        />
      ))}
    </Rows>
  );
}
