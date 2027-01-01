/**
 * The cards beside a draft, where the page has a column for them (docs/reports-and-sponsor.md section 12.2): how the report is
 * set up, each with the way to change it, and what is settled or known before it is approved, in the sheet's own order.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { ReportLanguage } from '@almodeer/domain';
import { interpolate, isolateName, joinList, pluralise, reportPaperWords, slipDay } from '@almodeer/i18n';
import { Act, Acts, DayField, Filter, NotSaved, Panel, PickField, Second, Unfolds, useLook, useTell, Words } from '../../kit';
import { BesideCard, type Spots } from '../../kit/sheet';
import { enteredDay } from '../../lib/dates';
import { useReportRefusal } from '../page/refusals';
import { reportSpan } from '../page/words';
import { goesWith, leftOut, OursAlone, Opening, Quiet, SHARED, stays, typedLines, type DraftNotesProps } from './DraftNotes';
import { toWhom } from './Given';
import { keysOf, partName } from './parts';
import { OPENING } from './ReportSheet';
import type { ReportSteps } from './useReportSteps';
import type { ManagedReport } from '../data';

/** One line of how the report is set up: what it is, what it holds, and the way to change that. `tall`: it holds more than one line, and is called beside the first. */
function Held({ label, end, tall = false, children }: { label: string; end?: ReactNode; tall?: boolean; children: ReactNode }) {
  const { c, scale } = useLook();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: tall ? 'baseline' : 'center', alignContent: 'center', columnGap: 14, rowGap: 2, minHeight: 44, paddingVertical: tall ? 12 : 6, borderTopWidth: 1, borderColor: c.hair }}>
      <Words as="note" tone="mute" style={{ width: 74 * scale }}>
        {label}
      </Words>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 120 * scale, minWidth: 0 }}>{children}</View>
      {end}
    </View>
  );
}

type Asks = 'company' | 'days';

/** `beside`: in the page's column. Under the sheet the opening has its note where it stands, and isn't said again. */
export function SetUpCard({ beside, onParts, readOnly, ...props }: DraftNotesProps & { beside: boolean; readOnly: boolean; onParts: () => void }) {
  const { page, paper, steps, settling } = props;
  const { locale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.setUp;
  const refused = useReportRefusal();
  const tell = useTell();
  const [open, setOpen] = useState<Asks | null>(null);
  const { setUp } = page;
  const at = { locale, today: page.today };
  const quiet = new Set(paper.quiet.flatMap((q) => q.blocks)).size;
  const parts = keysOf(paper).length - quiet;
  const edits = page.actions.edit && !readOnly;
  const change = (what: keyof typeof w.changes, onPress: () => void, landing?: string) =>
    edits ? (
      <Act small said={w.changes[what]} landing={landing} onPress={onPress}>
        {w.change}
      </Act>
    ) : undefined;
  const speak = (language: ReportLanguage) =>
    language !== setUp.language && steps.setUp.mutate({ language }, { onSuccess: () => tell(language === 'both' ? w.told.both : interpolate(w.told.language, { language: w.languages[language] })) });
  const failed = steps.setUp.error ?? steps.fresh.error;
  return (
    <BesideCard title={toWhom(w.title, page, locale)}>
      {page.occursOn ? <Quiet>{interpolate(page.occursOn < page.today ? words.note.due.was : words.note.due.on, { date: slipDay(at, page.occursOn) })}</Quiet> : null}
      <View aria-busy={steps.setUp.isPending} style={{ marginTop: 12 }}>
        {setUp.companies.length ? (
          <Held label={w.company} end={change('company', () => setOpen('company'))}>
            <Words as="note" record>
              {page.party}
            </Words>
          </Held>
        ) : null}
        <Held label={w.period} end={setUp.days ? change('period', () => setOpen('days')) : undefined}>
          <Words as="note">{reportSpan(at, page.period)}</Words>
        </Held>
        <Held label={w.parts} end={change('parts', onParts, 'parts')}>
          <Words as="note">{[pluralise(locale, w.says, parts), quiet ? interpolate(w.without, { count: quiet }) : null].filter(Boolean).join(locale === 'ar' ? '، و' : ', ')}</Words>
        </Held>
        <Held label={w.language}>
          {edits ? (
            <Filter small label={w.language} kinds={(['en', 'ar', 'both'] as const).map((id) => ({ id, words: id === 'both' ? w.both : words.languages[id] }))} chosen={setUp.language} onChoose={speak} />
          ) : (
            <Words as="note">{setUp.language === 'both' ? w.both : words.languages[setUp.language]}</Words>
          )}
        </Held>
        {/* While something in it waits for an answer, that is said with what else does. */}
        {!beside || !edits || settling.waits.includes(OPENING) ? null : (
          <Held label={w.opening} tall>
            <Opening {...props} />
          </Held>
        )}
        {page.composedOn < page.today ? (
          <Held
            label={w.figures}
            end={
              edits ? (
                <Act small waiting={steps.fresh.isPending} onPress={() => steps.fresh.mutate(undefined, { onSuccess: () => tell(words.told.fresh) })}>
                  {w.fresh}
                </Act>
              ) : undefined
            }
          >
            <Words as="note">{interpolate(w.from, { date: slipDay(at, page.composedOn) })}</Words>
          </Held>
        ) : null}
      </View>
      {failed && !open ? <NotSaved error={failed} why={refused(failed)} /> : null}
      {open === 'days' ? <DaysPanel page={page} steps={steps} onClose={() => setOpen(null)} /> : null}
      {open === 'company' ? <CompanyPanel page={page} steps={steps} onClose={() => setOpen(null)} /> : null}
    </BesideCard>
  );
}

interface SetUpPanel {
  page: ManagedReport;
  steps: ReportSteps;
  onClose: () => void;
}

/** The days the report covers. */
export function DaysPanel({ page, steps: { setUp }, onClose }: SetUpPanel) {
  const { locale } = useLook();
  const { days: w, told } = reportPaperWords(locale).setUp;
  const refused = useReportRefusal();
  const tell = useTell();
  const [from, setFrom] = useState<string>(page.period.from);
  const [to, setTo] = useState<string>(page.period.to);
  const [first, last] = [enteredDay(from), enteredDay(to, { today: page.today })];
  const wrong = !last.ok && last.problem === 'future' ? w.future : first.ok && last.ok && first.day > last.day ? w.order : null;
  const save = () => {
    if (!first.ok || !last.ok || wrong) return;
    const period = { from: first.day, to: last.day };
    setUp.mutate({ period }, { onSuccess: () => { tell(interpolate(told.period, { period: reportSpan({ locale, today: page.today }, period) })); onClose(); } });
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      foot={
        <>
          <Acts>
            <Second waiting={setUp.isPending} onPress={save}>
              {w.keep}
            </Second>
          </Acts>
          {setUp.error ? <NotSaved error={setUp.error} why={refused(setUp.error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <DayField label={w.from} value={from} onChange={setFrom} />
        <DayField label={w.to} value={to} onChange={setTo} error={wrong} example={false} />
      </View>
    </Panel>
  );
}

/** Which of the project's clients the report is for, while it was approved for none. */
export function CompanyPanel({ page, steps: { setUp }, onClose }: SetUpPanel) {
  const { locale } = useLook();
  const { whom: w, told, company } = reportPaperWords(locale).setUp;
  const refused = useReportRefusal();
  const tell = useTell();
  const { companies } = page.setUp;
  const [chosen, setChosen] = useState(page.setUp.partyId);
  const save = () => {
    const to = companies.find((c) => c.id === chosen);
    if (!to || to.id === page.setUp.partyId) return onClose();
    setUp.mutate({ partyId: to.id }, { onSuccess: () => { tell(interpolate(told.company, { name: isolateName(locale, to.name) })); onClose(); } });
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      sub={w.body}
      foot={
        <>
          <Acts>
            <Second waiting={setUp.isPending} onPress={save}>
              {w.keep}
            </Second>
          </Acts>
          {setUp.error ? <NotSaved error={setUp.error} why={refused(setUp.error)} /> : null}
        </>
      }
    >
      <PickField label={company} groups={[companies.map((c) => ({ id: c.id, words: c.name, record: true }))]} chosen={chosen} onChoose={setChosen} />
    </Panel>
  );
}

/** One thing to know: what it is about, said strongly, and what of it. */
function Known({ lead, children }: { lead?: string; children: string }) {
  return (
    <Words as="note" record="whole">
      {lead ? <Words as="note" weight="600">{`${lead} `}</Words> : null}
      {children}
    </Words>
  );
}

/** The milestones that come later than the contract's day, which a client isn't told: the first of them, and the rest behind a press. */
function Later({ lines }: { lines: readonly string[] }) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).before.later;
  const [all, setAll] = useState(false);
  const [first, ...rest] = lines;
  return (
    <View style={{ rowGap: 6 }}>
      <Known lead={w.client}>{[first, w.body].join(' ')}</Known>
      <Unfolds open={all} style={{ rowGap: 6 }}>
        {rest.map((line) => (
          <Quiet key={line}>{line}</Quiet>
        ))}
      </Unfolds>
      {rest.length && !all ? (
        <Acts>
          <Act small onPress={() => setAll(true)}>
            {pluralise(locale, w.more, rest.length)}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}

/** One of what stands in the card, with a line over all but the first. */
function Each({ spot, first, last, children }: { spot: ReturnType<Spots['spot']> | undefined; first: boolean; last: boolean; children: ReactNode }) {
  const { c } = useLook();
  return (
    <View ref={spot} style={{ paddingTop: first ? 8 : 14, paddingBottom: last ? 0 : 14, borderTopWidth: first ? 0 : 1, borderColor: c.hair }}>
      {children}
    </View>
  );
}

/** What is only good to know, under what waits for an answer. */
function Also({ children }: { children: string }) {
  const { c } = useLook();
  return (
    <Words weight="600" heading={3} style={{ paddingTop: 14, borderTopWidth: 1, borderColor: c.hair }}>
      {children}
    </Words>
  );
}

/** Everything that is settled or known before the report is approved. Nothing where there is nothing. */
export function BeforeCard({ spot, ...props }: DraftNotesProps & { /** The way to what must be settled leads here. */ spot: Spots['spot'] }) {
  const { page, laid, paper, settling, steps, onAdd, onOut } = props;
  const { locale, m } = useLook();
  const words = reportPaperWords(locale);
  const w = words.before;
  const refused = useReportRefusal();
  const keys = [...new Set([...keysOf(paper), ...laid.blocks.filter((b) => b.leftOut).map((b) => b.key as string)])];
  const notes = keys.flatMap((key) => (page.notes.blocks.find((n) => n.block === key)?.notes ?? []).filter((n) => n.is !== 'outside').map((n) => ({ ...n, key })));
  const later = notes.filter((n) => n.is === 'later').map((n) => n.text);
  const asks: { id: string; node: ReactNode }[] = [
    ...(settling.waits.includes(OPENING) ? [{ id: OPENING, node: <Opening {...props} /> }] : []),
    ...keys.filter((key) => settling.waits.includes(key)).map((key) => ({ id: key, node: <OursAlone id={key} of={settling.asides.get(key)!} {...props} /> })),
  ];
  const goes = SHARED.flatMap((key) => {
    const names = goesWith(key, page, laid, paper);
    return names.length ? [{ key, names }] : [];
  });
  const share = notes.some((n) => n.is === 'left_out' && n.key !== 'budget') && page.entryChoices.length > 0;
  const known: { id: string; node: ReactNode }[] = [
    ...(later.length ? [{ id: 'later', node: <Later lines={later} /> }] : []),
    ...goes.map(({ key, names }) => {
      const out = pluralise(locale, w.goes.out, names.length);
      return {
        id: `goes ${key}`,
        node: (
          <View>
            <Known lead={pluralise(locale, w.goes[key], names.length)}>{pluralise(locale, w.goes.safe, names.length, { names: joinList(locale, names) })}</Known>
            {page.actions.edit ? (
              <Acts>
                <Act small said={interpolate(w.goes.outSaid, { words: out, part: partName(m, key) })} waiting={steps.set.isPending} onPress={() => onOut({ of: 'block', key }, partName(m, key))}>
                  {out}
                </Act>
              </Acts>
            ) : null}
          </View>
        ),
      };
    }),
    ...notes.filter((n) => n.is !== 'later').map((n, i) => ({
      id: `${n.key} ${n.is} ${i}`,
      node: (
        <View>
          <Known lead={`${partName(m, n.key)}.`}>{n.text}</Known>
          {share && n.is === 'left_out' && n.key !== 'budget' ? (
            <Acts>
              <Act small onPress={onAdd}>
                {words.note.share}
              </Act>
            </Acts>
          ) : null}
        </View>
      ),
    })),
    ...keys.flatMap((key) => typedLines(locale, laid, key).map((line, i) => ({ id: `${key} typed ${i}`, node: <Known lead={`${partName(m, key)}.`}>{line}</Known> }))),
    ...keys.filter((key) => settling.isSettled(key)).map((key) => ({ id: `${key} settled`, node: <Known lead={`${partName(m, key)}.`}>{words.note.included}</Known> })),
    ...leftOut(locale, m, page.removed).map((line) => ({ id: line, node: <Known>{line}</Known> })),
  ];
  const failed = stays(steps.set, ...keys.filter((key) => !settling.waits.includes(key)).map((key) => ({ of: 'block' as const, key: key as (typeof SHARED)[number] })));
  if (!asks.length && !known.length) return null;
  // What waits for an answer is counted by itself, as the button at the head counts it.
  return (
    <BesideCard title={asks.length ? pluralise(locale, w.settle, asks.length) : pluralise(locale, w.know, known.length)}>
      {failed ? <NotSaved error={failed} why={refused(failed)} /> : null}
      <View style={{ marginTop: 4 }}>
        {asks.map(({ id, node }, i) => (
          <Each key={id} spot={spot(id)} first={i === 0} last={i === asks.length - 1 && !known.length}>
            {node}
          </Each>
        ))}
        {asks.length && known.length ? (
          <Also>{pluralise(locale, w.also, known.length)}</Also>
        ) : null}
        {known.map(({ id, node }, i) => (
          <Each key={id} spot={undefined} first={i === 0} last={i === known.length - 1}>
            {node}
          </Each>
        ))}
      </View>
    </BesideCard>
  );
}
