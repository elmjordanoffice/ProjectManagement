/**
 * Importing values (docs/closure-and-portfolio.md section 5.3): what a file holds, what the chosen one would record, what
 * it would change and what is left out of it, each row by the file's own number. Nothing is recorded before somebody has
 * read that, and an import is undone as one. For the managers.
 */
import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { BENEFIT_LIMITS, importPeriod, isIsoDate } from '@almodeer/domain';
import { benefitName, benefitPageWords, benefitPeriod, benefitPlain, benefitWhen, formatNumber, headlines, interpolate, isolate, isolateName, personName, pluralise, slipDay, type SlipReader } from '@almodeer/i18n';
import { Act, Acts, Answers, Band, Brief, Facts, Field, Go, Heading, LargeThing, Lines, Loading, NotLoaded, NotSaved, Panel, Row, Rows, useInFrame, useLook, useRest, Words } from '../kit';
import { Warning } from '../kit/parts/Warning';
import { useSaving } from '../lib/useSaving';
import { Two } from '../registers/Two';
import { useSaid } from '../registers/useSaid';
import { composeImport } from './compose';
import type { ImportActs, ImportSeen, ReadValues } from './contract';
import type { ImportRow } from './data';
import { periodInFile } from './recording';
import { BENEFITS_HREF } from './say';
import { whyNotImported } from './why';

/** Rows shown at first, and with each press after that. A file holds up to 2,000. */
const SHOWN = 8;
const MORE = 50;

type Past = ImportSeen['past'][number];

export interface ImportViewProps {
  seen: ImportSeen;
  acts: ImportActs;
  /** A file that has been read already. */
  first?: ReadValues | null;
}

function useImportFrame() {
  const { locale, m } = useLook();
  const { name } = benefitPageWords(locale).import;
  useInFrame({ name, back: { words: m.registerPages.views.benefits, href: BENEFITS_HREF } });
  return name;
}

export function ImportView({ seen, acts, first = null }: ImportViewProps) {
  const { locale, layout } = useLook();
  const w = benefitPageWords(locale).import;
  const at: SlipReader = { locale, today: seen.today };
  const name = useImportFrame();
  const [read, setRead] = useState(first);
  const [undoing, setUndoing] = useState<Past | null>(null);
  const choosing = useSaving();
  const { tell, said } = useSaid('import-said', acts.did);
  const phone = layout === 'phone';
  const choose = () =>
    choosing.save(async () => {
      const next = await acts.choose();
      if (next) setRead(next);
    });
  const undo = async (id: string) => {
    await acts.undo(id);
    setUndoing(null);
    tell(w.undoneNow);
  };
  const refused = choosing.error ? <Unread why={choosing.error instanceof Error ? choosing.error.message : String(choosing.error)} /> : null;
  return (
    <>
      {read ? (
        <Reading
          key={read.name}
          name={name}
          read={read}
          at={at}
          refused={refused}
          choosing={choosing.busy}
          onChoose={choose}
          onApply={async (why) => {
            const { id, kept } = await read.apply(why);
            setRead(null);
            tell(pluralise(locale, w.done, kept), () => acts.undo(id));
          }}
        />
      ) : (
        <Brief
          name={name}
          top={
            <>
              <LargeThing says={headlines.benefits.bring(at)} />
              <View style={{ marginTop: phone ? 16 : 20, gap: 20, maxWidth: 620 }}>
                <Words tone="mute">{w.body}</Words>
                <Acts>
                  <Go wide={phone} waiting={choosing.busy} landing="import-file" onPress={choose}>
                    {choosing.busy ? w.reading : w.choose}
                  </Go>
                </Acts>
                {refused}
                {said}
              </View>
            </>
          }
        >
          <Band ground="quiet">
            <Two>
              <Holds examples={seen.examples} />
              <View>
                <Heading>{w.past}</Heading>
                <View style={{ marginTop: 10 }}>{seen.past.length ? <PastImports past={seen.past} at={at} onUndo={setUndoing} /> : <Words tone="mute">{w.pastNone}</Words>}</View>
              </View>
            </Two>
          </Band>
        </Brief>
      )}
      {undoing ? <UndoPanel key={undoing.id} of={undoing} onUndo={() => undo(undoing.id)} onClose={() => setUndoing(null)} /> : null}
    </>
  );
}

/** The page before it knows the project's benefits, and when it couldn't. */
export function ImportWaiting({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const name = useImportFrame();
  return <Brief name={name} top={failed ? <NotLoaded error={failed} onRetry={onRetry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'button' }, { kind: 'rows', count: 5 }]} />} />;
}

/** Why a file couldn't be read, in the page's words, beside the button that chose it. */
function Unread({ why }: { why: string }) {
  return (
    <View role="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <Warning beside="note" size={18} />
      <Words as="note" weight="600" style={{ flexShrink: 1 }}>
        {why}
      </Words>
    </View>
  );
}

/** The columns a file is read by, with what would stand under them for one of the project's own benefits. */
function Holds({ examples }: { examples: ImportSeen['examples'] }) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).import;
  const one = examples.find(({ label, latest, measure }) => label && latest && measure.every);
  const cells: Partial<Record<keyof typeof w.columns, string>> = one ? { benefit: one.label!, for: periodInFile(one.measure.every, one.latest!.for), value: String(Number(one.latest!.value)) } : {};
  return (
    <View>
      <Heading>{w.holds}</Heading>
      <View style={{ marginTop: 10 }}>
        <Rows label={w.holds}>
          {(Object.keys(w.columns) as (keyof typeof w.columns)[]).map((column) => (
            <Row key={column} name={<>{w.columns[column]}</>} note={w.cells[column]} end={cells[column] ? <Words as="note">{isolate(cells[column])}</Words> : undefined} />
          ))}
        </Rows>
      </View>
    </View>
  );
}

function PastImports({ past, at, onUndo }: { past: ImportSeen['past']; at: SlipReader; onUndo: (one: Past) => void }) {
  const { locale } = at;
  const w = benefitPageWords(locale).import;
  return (
    <Some of={past} label={w.past}>
      {(one, landing) => (
        <Row
          key={one.id}
          landing={landing}
          plain
          name={one.fileName}
          note={
            <Facts of={[slipDay(at, one.on), one.by && isolateName(locale, one.by), pluralise(locale, w.kept, one.kept), one.undone && interpolate(w.undone, { date: slipDay(at, one.undone.on) }), one.undone?.by && isolateName(locale, one.undone.by)]} />
          }
          end={
            one.undone ? undefined : (
              <Act small said={interpolate(w.undoSaid, { file: isolateName(locale, one.fileName) })} onPress={() => onUndo(one)}>
                {w.undo}
              </Act>
            )
          }
        />
      )}
    </Some>
  );
}

function UndoPanel({ of: { fileName }, onUndo, onClose }: { of: Past; onUndo: () => Promise<void>; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = benefitPageWords(locale).import;
  const { busy, error, save } = useSaving();
  return (
    <Panel
      open
      onClose={onClose}
      title={w.undoTitle}
      foot={
        <>
          {error ? <NotSaved error={error} why={whyNotImported(m, error)} /> : null}
          <Go wide waiting={busy} onPress={() => save(onUndo)}>
            {w.undo}
          </Go>
        </>
      }
    >
      <View style={{ gap: 6 }}>
        <Words weight="600" record="whole">
          {fileName}
        </Words>
        <Words tone="mute">{w.undoBody}</Words>
      </View>
    </Panel>
  );
}

/** A list that may be long: its first rows, and more of them with each press. Each row takes the key that the keyboard lands on it by. */
function Some<One>({ of, label, children }: { of: readonly One[]; label: string; children: (one: One, landing: string) => ReactNode }) {
  const { locale } = useLook();
  const rest = useRest();
  const id = useId();
  const [shown, setShown] = useState(SHOWN);
  // One row more is no reason for a press.
  const rows = of.length <= shown + 1 ? of : of.slice(0, shown);
  return (
    <View style={{ gap: 12 }}>
      <Rows label={label}>{rows.map((one, i) => children(one, `${id}${i}`))}</Rows>
      {rows.length < of.length ? (
        <Acts>
          <Act small onPress={() => rest(`${id}${rows.length}`, () => setShown(shown + MORE))}>
            {pluralise(locale, benefitPageWords(locale).import.more, of.length - rows.length)}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}

interface ReadingProps {
  name: string;
  read: ReadValues;
  at: SlipReader;
  refused: ReactNode;
  choosing: boolean;
  onChoose: () => void;
  onApply: (why: string | null) => Promise<void>;
}

/** What one file would do: what it adds, the periods that hold another value, and the rows it is read without. */
function Reading({ name, read, at, refused, choosing, onChoose, onApply }: ReadingProps) {
  const { m, layout } = useLook();
  const { locale } = at;
  const w = benefitPageWords(locale).import;
  const { adds, changes, same, out } = composeImport(read.preview.rows);
  const [does, setDoes] = useState<'leave' | 'correct'>('leave');
  const [why, setWhy] = useState('');
  const { busy, error, save } = useSaving();
  const phone = layout === 'phone';
  const corrects = changes.length > 0 && does === 'correct';
  const count = adds.length + (corrects ? changes.length : 0);
  const before = read.preview.alreadyImported;
  const { benefits } = headlines;
  const says = adds.length ? benefits.adds(at, { n: adds.length }) : changes.length ? benefits.differs(at, { n: changes.length }) : benefits.nothing(at);
  const value = (row: ImportRow, of: string) => benefitPlain(locale, of, { decimals: row.decimals as 0 | 1 | 2 });
  const whose = (row: ImportRow) => [row.label, benefitWhen(at, row.every ?? undefined, row.for!), row.fromWords && isolateName(locale, row.fromWords)];
  const parts = [
    adds.length ? (
      <View key="adds">
        <Heading>{w.adds}</Heading>
        <View style={{ marginTop: 10 }}>
          <Some of={adds} label={w.adds}>
            {(row, landing) => <Row key={row.index} landing={landing} name={benefitName(row.title ?? row.benefitText)} note={<Facts of={whose(row)} />} end={<Words weight="600">{value(row, row.value!)}</Words>} />}
          </Some>
        </View>
      </View>
    ) : null,
    out.length || same ? (
      <View key="out">
        <Heading>{w.left}</Heading>
        <View style={{ marginTop: 10, gap: 14 }}>
          {out.length ? (
            <Some of={out} label={w.left}>
              {(row, landing) => <Row key={row.index} landing={landing} name={row.benefitText.trim() ? row.benefitText : '–'} note={<Lines of={[m.benefits.import.outcomes[row.outcome], refusedRow(at, row, w.row)]} />} />}
            </Some>
          ) : null}
          {same ? <Words tone="mute">{pluralise(locale, w.same, same)}</Words> : null}
        </View>
      </View>
    ) : null,
  ].filter((part) => part !== null);
  return (
    <Brief
      name={name}
      top={
        <>
          <LargeThing says={says} />
          <View style={{ marginTop: phone ? 16 : 20, gap: 4, maxWidth: 760 }}>
            <Words weight="600" heading={2} record="whole">
              {read.name}
            </Words>
            {before ? <Words tone="mute">{interpolate(w.before, { date: slipDay(at, before.on), name: isolateName(locale, personName(locale, before.by)) })}</Words> : null}
          </View>
          {changes.length ? (
            <View style={{ marginTop: phone ? 26 : 32, gap: 14, maxWidth: 760 }}>
              {/* Where the file adds nothing, the page's head has said it. */}
              {adds.length ? <Heading size="name">{pluralise(locale, w.changes, changes.length)}</Heading> : null}
              <Some of={changes} label={pluralise(locale, w.changes, changes.length)}>
                {(row, landing) => {
                  const facts = <Facts of={whose(row)} />;
                  const both = (
                    <Both
                      of={[
                        { name: w.recorded, value: row.replaces && value(row, row.replaces.value) },
                        { name: w.inFile, value: value(row, row.value!), next: true },
                      ]}
                    />
                  );
                  const under = (
                    <View style={{ gap: 10 }}>
                      <Words as="note" tone="mute">
                        {facts}
                      </Words>
                      {both}
                    </View>
                  );
                  return <Row key={row.index} landing={landing} name={benefitName(row.title ?? row.benefitText)} note={phone ? under : facts} end={phone ? undefined : both} />;
                }}
              </Some>
              <Answers
                label={pluralise(locale, w.changes, changes.length)}
                answers={[
                  { id: 'leave', words: w.leave },
                  { id: 'correct', words: pluralise(locale, w.correct, changes.length) },
                ]}
                chosen={does}
                onAnswer={setDoes}
              />
              {corrects ? <Field label={w.why} kind="lines" value={why} onChange={(words) => setWhy(words.slice(0, BENEFIT_LIMITS.reason))} /> : null}
            </View>
          ) : null}
          <View style={{ marginTop: 24, gap: 14 }}>
            <Acts>
              {count ? (
                <Go wide={phone} waiting={busy} notYet={corrects && !why.trim() ? w.whyMissing : null} onPress={() => save(() => onApply(corrects ? why.trim() : null))}>
                  {pluralise(locale, w.apply, count)}
                </Go>
              ) : null}
              <Act waiting={choosing} onPress={onChoose}>
                {w.another}
              </Act>
            </Acts>
            {error ? <NotSaved error={error} why={whyNotImported(m, error)} /> : null}
            {refused}
          </View>
        </>
      }
    >
      {parts.length ? (
        <Band ground="quiet">
          <Two>
            {parts[0]}
            {parts[1]}
          </Two>
        </Band>
      ) : null}
    </Brief>
  );
}

/** What is recorded and what the file holds, beside each other. */
function Both({ of }: { of: readonly { name: string; value: string | null | undefined; next?: boolean }[] }) {
  const { scale } = useLook();
  return (
    <View style={{ flexDirection: 'row', gap: 20 }}>
      {of.map(({ name, value, next = false }) =>
        value ? (
          <View key={name} style={{ minWidth: 72 * scale }}>
            <Words as="note" tone="mute">
              {name}
            </Words>
            <Words weight={next ? '600' : '400'} tone={next ? 'ink' : 'mute'}>
              {value}
            </Words>
          </View>
        ) : null,
      )}
    </View>
  );
}

/** A row that is left out, by the file's own number for it: "Row 5, February 2027, 2,350". */
function refusedRow({ locale }: SlipReader, row: ImportRow, words: string): string {
  return [interpolate(words, { n: formatNumber(locale, row.row) }), periodOf(row, locale), row.value && benefitPlain(locale, row.value, {})].filter(Boolean).join(' · ');
}

/** What a row's cell says it is for: a period where it names one, and else the cell as it was written. */
function periodOf({ for: on, every, forText }: ImportRow, locale: SlipReader['locale']): string {
  if (on) return benefitPeriod(locale, every ?? undefined, on);
  const text = forText.trim();
  if (isIsoDate(text)) return benefitPeriod(locale, 'recorded', text);
  const quarter = /Q[1-4]$/i.test(text) ? importPeriod(text, 'quarter') : null;
  if (quarter) return benefitPeriod(locale, 'quarter', quarter);
  const month = importPeriod(text, 'month');
  return month ? benefitPeriod(locale, 'month', month) : isolate(text);
}
