/**
 * Benefits (docs/ui/pages/roles.md section 13): how many are short of their target, each before and after against its
 * target on one scale, what comes next, and how their values come in. Managers add and confirm them; whoever answers for one
 * records its values; everyone else reads those that are shared with them.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { benefitCount, benefitName, benefitPageWords, benefitsHeadline, benefitWhen, interpolate, isolateName, pluralise, slipDay, type SlipReader } from '@almodeer/i18n';
import { Tracks } from '../drawings/benefit';
import { Act, Acts, Band, DatedRow, Facts, Go, Heading, Lines, ListPanel, Row, Rows, Second, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import type { Entry, OpenGap } from '../registers/data';
import { ExportPanel } from '../registers/ExportPanel';
import { ScopeFrame, type ScopeViews } from '../registers/scope/ScopeFrame';
import { Two } from '../registers/Two';
import { useSaid } from '../registers/useSaid';
import { composeNext, standingCounts, stoneOf, type NextUp } from './compose';
import type { BenefitsActs, BenefitsSeen } from './contract';
import { DraftsPanel } from './DraftsPanel';
import { FormPanel } from './FormPanel';
import { NotDone } from './NotDone';
import { RecordPanel } from './RecordPanel';
import { benefitHref, factsOf, IMPORT_HREF, standsOf, trackOf, tracksSaid } from './say';
import { WhyPanel } from './WhyPanel';

export type BenefitsOpen = { is: 'list' | 'add' | 'export' } | { is: 'drafts'; only?: string | null } | { is: 'record'; id: string; for: string } | { is: 'change'; entry: Entry } | { is: 'excuse'; gap: OpenGap };

export interface BenefitsViewProps {
  seen: BenefitsSeen;
  acts: BenefitsActs;
  views: ScopeViews;
  /** Where the full table is. */
  tableHref: string;
  opens?: BenefitsOpen | null;
}

/** How many of what comes next stand on the page before the rest are left to the full table. */
const NEXT = 6;

export function BenefitsView({ seen, acts, views, tableHref, opens = null }: BenefitsViewProps) {
  const { locale, layout } = useLook();
  const { today, manages, archivedOn, benefits, gaps, answerers } = seen;
  const w = benefitPageWords(locale);
  const at: SlipReader = { locale, today };
  const [open, setOpen] = useState<BenefitsOpen | null>(opens);
  const { tell, said } = useSaid('benefits-said');
  const { counts, untold } = standingCounts(benefits);
  const phone = layout === 'phone';
  // Nothing about a benefit is changed on an archived project; its values are still recorded.
  const changes = manages && archivedOn === null;
  const drafts = changes ? seen.drafts : [];
  const lacks = changes && gaps.length > 0;
  const close = () => setOpen(null);
  const done = (words: string, back?: () => Promise<unknown>) => (close(), tell(words, back));
  const recorded = open?.is === 'record' ? benefits.find(({ id }) => id === open.id) : undefined;
  const Add = benefits.length || drafts.length ? Second : Go;
  return (
    <>
      <ScopeFrame
        views={views}
        says={benefitsHeadline(at, counts, untold)}
        ends={benefits.length && !lacks ? 'quiet' : 'paper'}
        end={
          benefits.length ? (
            <Acts>
              <Act small onPress={() => setOpen({ is: 'list' })}>
                {w.asList}
              </Act>
              {changes ? <Second onPress={() => setOpen({ is: 'add' })}>{w.add}</Second> : null}
            </Acts>
          ) : null
        }
        top={
          <>
            {drafts.length ? (
              <View style={{ marginTop: phone ? 20 : 26 }}>
                <Drafted count={drafts.length} onRead={() => setOpen({ is: 'drafts' })} onAll={() => acts.confirm(drafts)} />
              </View>
            ) : null}
            {said ? <View style={{ marginTop: phone ? 18 : 22 }}>{said}</View> : null}
            {benefits.length ? (
              <View style={{ marginTop: phone ? 26 : 32 }}>
                <Tracks rows={benefits.map((b) => trackOf(at, b))} said={tracksSaid(at, benefits)} onRest={() => setOpen({ is: 'list' })} />
              </View>
            ) : (
              <View style={{ marginTop: phone ? 20 : 26, gap: 20, maxWidth: 620 }}>
                <Words tone="mute">{changes ? w.none : w.noneRead}</Words>
                {changes ? (
                  <Acts>
                    <Add wide={phone} onPress={() => setOpen({ is: 'add' })}>
                      {w.add}
                    </Add>
                  </Acts>
                ) : null}
              </View>
            )}
          </>
        }
      >
        {benefits.length ? (
          <Band ground="quiet">
            <Two>
              <Next at={at} benefits={benefits} tableHref={tableHref} onRecord={(id, on) => setOpen({ is: 'record', id, for: on })} />
              <Values seen={seen} tableHref={tableHref} onExport={() => setOpen({ is: 'export' })} />
            </Two>
          </Band>
        ) : null}
        {lacks ? (
          <Band>
            <Heading>{w.gaps.title}</Heading>
            <View style={{ marginTop: 10 }}>
              <Lacking gaps={gaps} benefits={benefits} onExcuse={(gap) => setOpen({ is: 'excuse', gap })} />
            </View>
          </Band>
        ) : null}
      </ScopeFrame>
      <ListPanel
        open={open?.is === 'list'}
        onClose={close}
        title={pluralise(locale, w.all, benefits.length)}
        groups={[{ id: 'all', items: benefits.map((b) => ({ id: b.id, name: benefitName(b.title), state: stoneOf(b), note: <Facts of={[standsOf(at, b), ...factsOf(at, b)]} />, open: { href: benefitHref(b.id) } })) }]}
      />
      {open?.is === 'add' || open?.is === 'change' ? (
        <FormPanel
          entry={open.is === 'change' ? open.entry : null}
          answerers={answerers}
          onSave={async (input) => {
            if (open.is === 'change') {
              await acts.change(open.entry, input);
              setOpen({ is: 'drafts' });
            } else done(interpolate(w.form.added, { label: (await acts.add(input)).label }));
          }}
          onClose={open.is === 'change' ? () => setOpen({ is: 'drafts' }) : close}
        />
      ) : null}
      {open?.is === 'drafts' ? <DraftsPanel drafts={drafts} only={open.only} acts={acts} onChange={(entry) => setOpen({ is: 'change', entry })} onClose={close} onDone={done} /> : null}
      {open?.is === 'record' && recorded ? <RecordPanel benefit={recorded} today={today} of={{ correcting: false, kind: 'value', for: open.for }} onSave={(input) => acts.record(recorded, input)} onClose={close} onDone={done} /> : null}
      {open?.is === 'excuse' ? (
        <WhyPanel
          title={w.gaps.fineTitle}
          name={benefitName(benefitOf(benefits, open.gap)?.title ?? '')}
          body={lackOf(w.gaps, open.gap)}
          label={w.gaps.why}
          missing={w.gaps.whyMissing}
          action={w.gaps.keep}
          onSave={async (why) => done(w.gaps.done, await acts.excuse(open.gap, why!))}
          onClose={close}
        />
      ) : null}
      <ExportPanel open={open?.is === 'export'} onClose={close} title={w.values.exportTitle} external={manages} link={acts.exportLink} />
    </>
  );
}

/** The benefits somebody drafted: they stand nowhere until a manager has confirmed them. */
function Drafted({ count, onRead, onAll }: { count: number; onRead: () => void; onAll: () => Promise<void> }) {
  const { locale, layout } = useLook();
  const w = benefitPageWords(locale).drafts;
  const { busy, error, save } = useSaving();
  const phone = layout === 'phone';
  return (
    <View style={phone ? { gap: 14 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 32, rowGap: 12 }}>
      <Words as="name" heading={2} style={phone ? undefined : { flexShrink: 1 }}>
        {pluralise(locale, w.title, count)}
      </Words>
      <Acts>
        <Go onPress={onRead}>{pluralise(locale, w.read, count)}</Go>
        <Act waiting={busy} onPress={() => save(onAll)}>
          {pluralise(locale, w.all, count)}
        </Act>
      </Acts>
      {error ? <NotDone error={error} /> : null}
    </View>
  );
}

/** What comes next, by day: the values that wait, the ones that can be recorded soon, and the targets that fall due. */
function Next({ at, benefits, tableHref, onRecord }: { at: SlipReader; benefits: BenefitsSeen['benefits']; tableHref: string; onRecord: (id: string, on: string) => void }) {
  const { locale } = at;
  const w = benefitPageWords(locale).next;
  const next = composeNext(benefits, at.today);
  const shown = next.length > NEXT ? next.slice(0, NEXT) : next;
  const waits = benefits.some(({ state, start }) => state === 'not_started' && start?.kind === 'go_live' && !start.undated);
  return (
    <View>
      <Heading>{w.title}</Heading>
      <View style={{ marginTop: 10, gap: 14 }}>
        {next.length ? (
          <Rows label={w.title}>
            {shown.map((one) => (
              <Coming key={`${one.is}:${one.on}:${'benefits' in one ? one.every : one.benefit.id}`} one={one} at={at} two={shown.some(({ on }) => on.slice(0, 4) !== at.today.slice(0, 4))} onRecord={onRecord} />
            ))}
          </Rows>
        ) : null}
        {next.length > shown.length ? (
          <Acts>
            <Act small href={tableHref}>
              {pluralise(locale, w.more, next.length - shown.length)}
            </Act>
          </Acts>
        ) : null}
        {waits ? <Words tone="mute">{benefitPageWords(locale).first}</Words> : next.length ? null : <Words tone="mute">{w.none}</Words>}
      </View>
    </View>
  );
}

function Coming({ one, at, two, onRecord }: { one: NextUp; at: SlipReader; two: boolean; onRecord: (id: string, on: string) => void }) {
  const { locale, today } = at;
  const w = benefitPageWords(locale).next;
  // A phone has no room for two of them on a line.
  const Told = useLook().layout === 'phone' ? Lines : Facts;
  const row = (name: string, note: ReactNode, more: { end?: ReactNode; open?: { href: string } }) => <DatedRow when={{ on: one.on }} today={today} two={two} name={<>{name}</>} note={note} {...more} />;
  if (one.is === 'soon') {
    const names = one.benefits.length > 2 ? benefitCount(locale, one.benefits.length) : <Told of={one.benefits.map(({ title }) => isolateName(locale, benefitName(title)))} />;
    return row(pluralise(locale, w.soon, one.benefits.length, { period: benefitWhen(at, one.every, one.for) }), names, one.benefits.length === 1 ? { open: { href: benefitHref(one.benefits[0]!.id) } } : {});
  }
  const { benefit } = one;
  const name = benefitName(benefit.title);
  const open = { href: benefitHref(benefit.id) };
  if (one.is !== 'due') {
    const owner = benefit.owner ? interpolate(w.owner, { name: isolateName(locale, benefit.owner.name) }) : w.nobody;
    return row(one.is === 'target' ? w.target : w.starts, <Told of={[isolateName(locale, name), owner]} />, { open });
  }
  const period = benefitWhen(at, benefit.measure.every, one.for);
  const record = (
    <Act small said={interpolate(w.recordSaid, { benefit: isolateName(locale, name), period })} onPress={() => onRecord(benefit.id, one.for)}>
      {w.record}
    </Act>
  );
  return row(one.count > 1 ? pluralise(locale, w.dueMore, one.count) : interpolate(w.due, { period }), isolateName(locale, name), { open, ...(benefit.canRecord ? { end: record } : {}) });
}

/** How the values come in, and the page's other forms. */
function Values({ seen: { today, manages, archivedOn, lastImport }, tableHref, onExport }: { seen: BenefitsSeen; tableHref: string; onExport: () => void }) {
  const { locale, m } = useLook();
  const w = benefitPageWords(locale).values;
  const came = lastImport ? pluralise(locale, w.last, lastImport.kept, { date: slipDay({ locale, today }, lastImport.on), file: isolateName(locale, lastImport.fileName) }) : manages ? w.none : w.readers;
  return (
    <View>
      <Heading>{w.title}</Heading>
      <View style={{ marginTop: 12, gap: 16 }}>
        <Words tone="mute">{came}</Words>
        {archivedOn ? <Words tone="mute">{m.benefits.view.archived}</Words> : null}
        <Acts>
          {manages ? (
            <Act small href={IMPORT_HREF}>
              {w.import}
            </Act>
          ) : null}
          <Act small href={tableHref}>
            {w.table}
          </Act>
          <Act small onPress={onExport}>
            {w.export}
          </Act>
        </Acts>
      </View>
    </View>
  );
}

const benefitOf = (benefits: BenefitsSeen['benefits'], { target }: OpenGap) => (target.kind === 'entry' ? benefits.find(({ id }) => id === target.id) : undefined);
const lackOf = (w: ReturnType<typeof benefitPageWords>['gaps'], { variant }: Pick<OpenGap, 'variant'>) => (variant === 'owner' ? w.owner : w.measure);

/** What a benefit still lacks: completed on its page, or kept as it is with a reason. */
function Lacking({ gaps, benefits, onExcuse }: { gaps: BenefitsSeen['gaps']; benefits: BenefitsSeen['benefits']; onExcuse: (gap: OpenGap) => void }) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).gaps;
  return (
    <Rows label={w.title}>
      {gaps.map((gap) => {
        const benefit = benefitOf(benefits, gap);
        if (!benefit) return null;
        const name = benefitName(benefit.title);
        const said = isolateName(locale, name);
        return (
          <Row
            key={gap.key}
            name={name}
            note={lackOf(w, gap)}
            end={
              <Acts>
                <Act small href={`${benefitHref(benefit.id)}?change=1`} said={interpolate(w.completeSaid, { benefit: said })}>
                  {w.complete}
                </Act>
                <Act small onPress={() => onExcuse(gap)} said={interpolate(w.fineSaid, { benefit: said })}>
                  {w.fine}
                </Act>
              </Acts>
            }
          />
        );
      })}
    </Rows>
  );
}
